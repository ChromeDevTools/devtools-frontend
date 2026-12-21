// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';
import type {SinonStub, SinonStubbedInstance} from 'sinon';

import * as Common from '../../core/common/common.js';
import type * as ProtocolClient from '../../core/protocol_client/protocol_client.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import * as Protocol from '../../generated/protocol.js';
import * as ChangeTracker from '../../models/change_tracker/change_tracker.js';
import * as ComputedStyle from '../../models/computed_style/computed_style.js';
import {dispatchClickEvent, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {createTarget} from '../../testing/EnvironmentHelpers.js';
import {expectCalled, spyCall} from '../../testing/ExpectStubCall.js';
import {setupActionRegistry, setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {someMutations} from '../../testing/MutationHelpers.js';
import {
  getMatchedStyles,
  getMatchedStylesWithBlankRule,
  getMatchedStylesWithStylesheet,
  ruleMatch,
} from '../../testing/StyleHelpers.js';
import * as CodeMirror from '../../third_party/codemirror.next/codemirror.next.js';
import * as Tooltips from '../../ui/components/tooltips/tooltips.js';
import {Icon} from '../../ui/kit/kit.js';
import * as ColorPicker from '../../ui/legacy/components/color_picker/color_picker.js';
import * as InlineEditor from '../../ui/legacy/components/inline_editor/inline_editor.js';
import * as LegacyUI from '../../ui/legacy/legacy.js';
import {html, render} from '../../ui/lit/lit.js';
import * as SettingsUI from '../../ui/settings/settings.js';

import * as ElementsComponents from './components/components.js';
import * as Elements from './elements.js';

describe('StylePropertyTreeElement', () => {
  setupLocaleHooks();
  const env = setupGlobalTestUniverseHooks();
  let stylesSidebarPane: Elements.StylesSidebarPane.StylesSidebarPane;
  let computedStyleModel: ComputedStyle.ComputedStyleModel.ComputedStyleModel;
  let changeTracker: SinonStubbedInstance<ChangeTracker.ChangeTracker.ChangeTracker>;
  let connection: MockCDPConnection;
  let mockVariableMap: Record<string, string|SDK.CSSProperty.CSSProperty>;
  let matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles;
  let fakeComputeCSSVariable: SinonStub<[
    style: SDK.CSSStyleDeclaration.CSSStyleDeclaration,
    variableName: string,
    containerNode?: SDK.DOMModel.DOMNode|undefined,
  ],
                                        SDK.CSSMatchedStyles.CSSVariableValue|null>;
  let cssModel: SDK.CSSModel.CSSModel;

  const environmentVariables = {a: 'A'};

  beforeEach(async () => {
    connection = new MockCDPConnection();
    computedStyleModel = new ComputedStyle.ComputedStyleModel.ComputedStyleModel();
    changeTracker = sinon.createStubInstance(ChangeTracker.ChangeTracker.ChangeTracker);
    stylesSidebarPane = new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel, changeTracker);
    mockVariableMap = {
      '--a': 'red',
      '--b': 'blue',
      '--blue': 'blue',
      '--space': 'shorter hue',
      '--garbage-space': 'this-is-garbage-text',
      '--prop': 'customproperty',
      '--zero': '0',
      '--empty': '',
    };

    matchedStyles = await getMatchedStylesWithBlankRule({
      cssModel: new SDK.CSSModel.CSSModel(createTarget({connection})),
      range: {
        startLine: 0,
        startColumn: 0,
        endLine: 0,
        endColumn: 1,
      },
      getEnvironmentVariablesCallback: () => ({environmentVariables}),
      connection,
    });
    sinon.stub(matchedStyles, 'availableCSSVariables').returns(Object.keys(mockVariableMap));
    fakeComputeCSSVariable = sinon.stub(matchedStyles, 'computeCSSVariable').callsFake((_style, name, _node) => {
      const value = mockVariableMap[name];
      if (!value) {
        return null;
      }
      if (typeof value === 'string') {
        return {
          value,
          declaration: new SDK.CSSMatchedStyles.CSSValueSource(sinon.createStubInstance(SDK.CSSProperty.CSSProperty)),
        };
      }
      return {value: value.value, declaration: new SDK.CSSMatchedStyles.CSSValueSource(value)};
    });

    void env.universe.cssWorkspaceBinding;

    connection.setSuccessHandler('CSS.enable', () => ({}));
    cssModel = new SDK.CSSModel.CSSModel(createTarget({connection}));
    await cssModel.resumeModel();
    const domModel = cssModel.domModel();
    const node = new SDK.DOMModel.DOMNode(domModel);
    node.id = 0 as Protocol.DOM.NodeId;
    LegacyUI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);
    computedStyleModel.node = node;
    await stylesSidebarPane.updateComplete;
  });

  afterEach(async () => {
    await stylesSidebarPane.updateComplete;
  });

  function addProperty(name: string, value: string, longhandProperties: Protocol.CSS.CSSProperty[] = []) {
    const property = new SDK.CSSProperty.CSSProperty(
        matchedStyles.nodeStyles()[0], matchedStyles.nodeStyles()[0].pastLastSourcePropertyIndex(), name, value, true,
        false, true, false, '', undefined, longhandProperties);
    matchedStyles.nodeStyles()[0].allProperties().push(property);
    return property;
  }

  async function getTreeElementForFunctionRule(functionName: string, result: string, propertyName = 'result') {
    const matchedStyles = await getMatchedStyles({
      connection,
      functionRules:
          [{name: {text: functionName}, origin: Protocol.CSS.StyleSheetOrigin.Regular, parameters: [], children: []}],
    });

    const property = new SDK.CSSProperty.CSSProperty(
        matchedStyles.functionRules()[0].style, matchedStyles.functionRules()[0].style.pastLastSourcePropertyIndex(),
        propertyName, result, true, false, true, false, '', undefined, []);
    matchedStyles.functionRules()[0].style.allProperties().push(property);
    return new Elements.StylePropertyTreeElement.StylePropertyTreeElement({
      stylesContainer: new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel),
      section: new Elements.StylePropertiesSection.StylePropertiesSection(
          new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel), matchedStyles, property.ownerStyle, 0,
          null, null, null),
      matchedStyles,
      property,
      isShorthand: false,
      inherited: false,
      overloaded: false,
      newProperty: true,
    });
  }

  function getTreeElement(name: string, value: string, longhandProperties: Protocol.CSS.CSSProperty[] = []) {
    const property = addProperty(name, value, longhandProperties);
    const section = new Elements.StylePropertiesSection.StylePropertiesSection(
        new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel), matchedStyles, property.ownerStyle, 0,
        null, null, null);
    return new Elements.StylePropertyTreeElement.StylePropertyTreeElement({
      stylesContainer: stylesSidebarPane,
      section,
      matchedStyles,
      property,
      isShorthand: longhandProperties.length > 0,
      inherited: false,
      overloaded: false,
      newProperty: true,
    });
  }

  // The value of a property renders asynchronously, and only when its element is in the document. This puts the
  // tree element into the document, unless it is there already, and waits until the value is rendered.
  async function renderValue(element: Elements.StylePropertyTreeElement.StylePropertyTreeElement):
      Promise<HTMLElement> {
    const {valueElement} = element;
    assert.exists(valueElement);
    const root = valueElement.getRootNode({composed: true});
    if (root !== document) {
      renderElementIntoDOM(root, {allowMultipleChildren: true});
    }
    await LegacyUI.Widget.Widget.allUpdatesComplete;
    return valueElement;
  }

  async function updateTitle(element: Elements.StylePropertyTreeElement.StylePropertyTreeElement):
      Promise<HTMLElement> {
    element.updateTitle();
    return await renderValue(element);
  }

  async function expand(element: Elements.StylePropertyTreeElement.StylePropertyTreeElement): Promise<void> {
    element.expand();
    for (const child of element.children()) {
      assert.instanceOf(child, Elements.StylePropertyTreeElement.StylePropertyTreeElement);
      await renderValue(child);
    }
  }
  describe('updateTitle', () => {
    it('timing swatch, shadow swatch and length swatch are not shown for longhands expanded inside shorthands',
       async () => {
         const stylePropertyTreeElement = getTreeElement('', '', [
           {name: 'animation-timing-function', value: 'linear'},
           {name: 'text-shadow', value: '2px 2px #ff0000'},
           {name: 'box-shadow', value: '2px 2px #ff0000'},
           {name: 'margin-top', value: '10px'},
         ]);
         await stylePropertyTreeElement.onpopulate();

         await updateTitle(stylePropertyTreeElement);
         await expand(stylePropertyTreeElement);

         const assertNullSwatchOnChildAt = (n: number, swatchSelector: string) => {
           const childValueElement =
               (stylePropertyTreeElement.childAt(n) as Elements.StylePropertyTreeElement.StylePropertyTreeElement)
                   .valueElement;
           assert.exists(childValueElement);
           assert.notExists(childValueElement.querySelector(swatchSelector));
         };
         assertNullSwatchOnChildAt(0, 'devtools-bezier-swatch');
         assertNullSwatchOnChildAt(1, '[is="css-shadow-swatch"]');
         assertNullSwatchOnChildAt(2, '[is="css-shadow-swatch"]');
         assertNullSwatchOnChildAt(3, 'devtools-css-length');
       });

    it('is able to expand longhands with vars', async () => {
      connection.setHandler('CSS.getLonghandProperties', null);
      connection.setHandler('CSS.getLonghandProperties', (request: Protocol.CSS.GetLonghandPropertiesRequest) => {
        if (request.shorthandName !== 'shorthand') {
          return {error: {message: 'Invalid shorthand', code: -32000 as ProtocolClient.CDPConnection.CDPErrorStatus}};
        }
        const longhands = request.value.split(' ');
        if (longhands.length !== 3) {
          return {error: {message: 'Invalid value', code: -32000 as ProtocolClient.CDPConnection.CDPErrorStatus}};
        }
        return {
          result: {
            longhandProperties: [
              {name: 'first', value: longhands[0]},
              {name: 'second', value: longhands[1]},
              {name: 'third', value: longhands[2]},
            ],
          },
        };
      });
      const stylePropertyTreeElement = getTreeElement(
          'shorthand', 'var(--a) var(--space)',
          [{name: 'first', value: ''}, {name: 'second', value: ''}, {name: 'third', value: ''}]);
      await stylePropertyTreeElement.onpopulate();
      await updateTitle(stylePropertyTreeElement);
      await expand(stylePropertyTreeElement);
      const children = stylePropertyTreeElement.children().map(
          child => (child as Elements.StylePropertyTreeElement.StylePropertyTreeElement).valueElement?.innerText);
      assert.deepEqual(children, ['red', 'shorter', 'hue']);
    });

    it('does not break inspector for empty URL', async () => {
      const stylePropertyTreeElement = getTreeElement('background-image', 'url()');
      await updateTitle(stylePropertyTreeElement);
      assert.exists(stylePropertyTreeElement.valueElement);
      assert.strictEqual(stylePropertyTreeElement.valueElement.textContent, 'url()');
    });

    describe('color-mix swatch', () => {
      it('should show color mix swatch when color-mix is used with a color', async () => {
        const stylePropertyTreeElement = getTreeElement('color', 'color-mix(in srgb, red, blue)');
        await updateTitle(stylePropertyTreeElement);

        const colorMixSwatch = stylePropertyTreeElement.valueElement?.querySelector('.color-mix-swatch');
        const colorSwatches =
            Array.from(stylePropertyTreeElement.valueElement?.querySelectorAll('devtools-color-swatch') || []);
        assert.exists(colorMixSwatch);
        assert.exists(colorSwatches.find(colorSwatch => colorSwatch.nextElementSibling?.textContent === 'red'));
        assert.exists(colorSwatches.find(colorSwatch => colorSwatch.nextElementSibling?.textContent === 'blue'));
      });

      for (const value
               of ['color-mix(red, blue)', 'color-mix(in hsl, teal)', 'color-mix(in srgb, red, green 20%, blue)']) {
        it(`should show color mix swatch for ${value}`, async () => {
          const stylePropertyTreeElement = getTreeElement('color', value);
          await updateTitle(stylePropertyTreeElement);

          const colorMixSwatchEl = stylePropertyTreeElement.valueElement?.querySelector('.color-mix-swatch');
          assert.exists(colorMixSwatchEl);
          assert.strictEqual(colorMixSwatchEl.getAttribute('aria-label'), value);
          assert.strictEqual(stylePropertyTreeElement.valueElement?.innerText, value);
        });
      }

      it('updates the color mix swatch when the third color changes', async () => {
        const stylePropertyTreeElement = getTreeElement('color', 'color-mix(in srgb, red, red, red)');
        await updateTitle(stylePropertyTreeElement);
        assert.exists(stylePropertyTreeElement.valueElement);

        const colorMixSwatchEl = stylePropertyTreeElement.valueElement.querySelector('.color-mix-swatch');
        assert.exists(colorMixSwatchEl);
        const colorSwatches = stylePropertyTreeElement.valueElement.querySelectorAll('devtools-color-swatch');
        assert.lengthOf(colorSwatches, 3);
        const newColor = Common.Color.parse('#0000ff');
        assert.exists(newColor);
        colorSwatches[2].setColor(newColor);
        assert.strictEqual(colorMixSwatchEl.getAttribute('aria-label'), 'color-mix(in srgb, red, red, #0000ff)');
      });

      it('should show color mix swatch when color-mix is used with a known variable as color', async () => {
        const stylePropertyTreeElement = getTreeElement('color', 'color-mix(in srgb, var(--a), var(--b))');
        await updateTitle(stylePropertyTreeElement);

        const colorMixSwatch = stylePropertyTreeElement.valueElement?.querySelector('.color-mix-swatch');
        const cssVarSwatches =
            Array.from(stylePropertyTreeElement.valueElement?.querySelectorAll<HTMLElement>('.link-swatch') || []);
        assert.exists(colorMixSwatch);
        assert.exists(cssVarSwatches.find(cssVarSwatch => cssVarSwatch.innerText === '--a'));
        assert.exists(cssVarSwatches.find(cssVarSwatch => cssVarSwatch.innerText === '--b'));
      });

      it('should not show color mix swatch when color-mix is used with an unknown variable as color', async () => {
        const stylePropertyTreeElement = getTreeElement('color', 'color-mix(in srgb, var(--unknown-a), var(--b))');
        await updateTitle(stylePropertyTreeElement);

        const colorMixSwatch = stylePropertyTreeElement.valueElement?.querySelector('.color-mix-swatch');
        assert.isNull(colorMixSwatch);
      });

      it('should show color mix swatch when color-mix is used with a known variable in interpolation method',
         async () => {
           const stylePropertyTreeElement =
               getTreeElement('color', 'color-mix(in lch var(--space), var(--a), var(--b))');
           await updateTitle(stylePropertyTreeElement);

           const colorMixSwatch = stylePropertyTreeElement.valueElement?.querySelector('.color-mix-swatch');
           assert.exists(colorMixSwatch);
         });

      it('should show color mix swatch when color-mix is used with an known variable in interpolation method even if it is not a valid method',
         async () => {
           const stylePropertyTreeElement =
               getTreeElement('color', 'color-mix(in lch var(--garbage-space), var(--a), var(--b))');
           await updateTitle(stylePropertyTreeElement);

           const colorMixSwatch = stylePropertyTreeElement.valueElement?.querySelector('.color-mix-swatch');
           assert.exists(colorMixSwatch);
         });

      it('should not show color mix swatch when color-mix is used with an unknown variable in interpolation method',
         async () => {
           const stylePropertyTreeElement =
               getTreeElement('color', 'color-mix(in lch var(--not-existing-space), var(--a), var(--b))');

           await updateTitle(stylePropertyTreeElement);

           const colorMixSwatch = stylePropertyTreeElement.valueElement?.querySelector('.color-mix-swatch');
           assert.isNull(colorMixSwatch);
         });

      it('shows a popover with its computed color as RGB if possible', async () => {
        const stylePropertyTreeElement = getTreeElement('color', 'color-mix(in srgb, red 50%, yellow)');
        stylePropertyTreeElement.treeOutline = new LegacyUI.TreeOutline.TreeOutline();

        await updateTitle(stylePropertyTreeElement);
        const colorMixSwatch = stylePropertyTreeElement.valueElement?.querySelector('.color-mix-swatch');
        assert.exists(colorMixSwatch);

        const tooltip = stylePropertyTreeElement.valueElement?.querySelector<Tooltips.Tooltip.Tooltip>(
            ':scope > devtools-widget > devtools-tooltip');
        assert.exists(tooltip);
        tooltip.showPopover();
        assert.strictEqual(tooltip.textContent, '#ff8000');
      });

      it('shows a popover with its computed color as wide gamut if necessary', async () => {
        const stylePropertyTreeElement = getTreeElement('color', 'color-mix(in srgb, oklch(.5 .5 .5) 50%, yellow)');

        await updateTitle(stylePropertyTreeElement);
        const colorMixSwatch = stylePropertyTreeElement.valueElement?.querySelector('.color-mix-swatch');
        assert.exists(colorMixSwatch);

        const tooltip = stylePropertyTreeElement.valueElement?.querySelector<Tooltips.Tooltip.Tooltip>(
            ':scope > devtools-widget > devtools-tooltip');
        tooltip?.showPopover();
        assert.strictEqual(tooltip?.textContent, 'color(srgb 1 0.24 0.17)');
      });

      it('propagates updates to outer color-mixes', async () => {
        const stylePropertyTreeElement =
            getTreeElement('color', 'color-mix(in srgb, color-mix(in oklch, red, green), blue)');
        await updateTitle(stylePropertyTreeElement);

        assert.exists(stylePropertyTreeElement.valueElement);

        const [outerColorMixEl, innerColorMixEl] =
            Array.from(stylePropertyTreeElement.valueElement.querySelectorAll('.color-mix-swatch'));
        assert.exists(outerColorMixEl);
        assert.exists(innerColorMixEl);
        assert.strictEqual(outerColorMixEl.getAttribute('aria-label'),
                           'color-mix(in srgb, color-mix(in oklch, red, green), blue)');
        assert.strictEqual(innerColorMixEl.getAttribute('aria-label'), 'color-mix(in oklch, red, green)');

        const colorSwatch = stylePropertyTreeElement.valueElement.querySelector('devtools-color-swatch');
        assert.isOk(colorSwatch);
        const newColor = colorSwatch.color?.as(Common.Color.Format.HEX);
        assert.isOk(newColor);
        colorSwatch.setColor(newColor);
        assert.strictEqual(innerColorMixEl.getAttribute('aria-label'), 'color-mix(in oklch, #ff0000, green)');
        assert.strictEqual(outerColorMixEl.getAttribute('aria-label'),
                           'color-mix(in srgb, color-mix(in oklch, #ff0000, green), blue)');
      });

      for (const value of ['color-mix(in srgb, black, white)', 'color-mix(in srgb, black, white, grey)']) {
        it(`supports evaluation during tracing of ${value}`, async () => {
          const property = addProperty('color', value);
          connection.setHandler('CSS.resolveValues', null);
          connection.setSuccessHandler('CSS.resolveValues',
                                       (request: Protocol.CSS.ResolveValuesRequest) =>
                                           ({results: request.values.map(v => v === property.value ? 'grey' : v)}));
          const matchedResult = property.parseValue(matchedStyles, new Map());

          const context =
              new Elements.PropertyRenderer.TracingContext(new Elements.PropertyRenderer.Highlighting(), false);
          assert.isTrue(context.nextEvaluation());
          const valueElement = Elements.PropertyRenderer.Renderer.renderValueElement(
              property, matchedResult,
              Elements.StylePropertyTreeElement.getPropertyRenderers(property.name, matchedStyles.nodeStyles()[0],
                                                                     stylesSidebarPane, matchedStyles, null, new Map(),
                                                                     null),
              context);
          renderElementIntoDOM(valueElement);
          await LegacyUI.Widget.Widget.allUpdatesComplete;

          const colorSwatch = valueElement.querySelector('devtools-color-swatch');
          assert.exists(colorSwatch);
          const setColorTextCall = spyCall(colorSwatch, 'setColor');

          assert.isTrue(await context.runAsyncEvaluations());
          assert.strictEqual((await setColorTextCall).args[0].asString(), '#808080');
          assert.strictEqual(valueElement.innerText, '#808080');
        });
      }

      it('does not show color mix swatch when color-mix is used with multi-color arguments', async () => {
        for (const value of ['color-mix(in srgb, red blue, green)', 'color-mix(in srgb, red, green blue)']) {
          const stylePropertyTreeElement = getTreeElement('color', value);
          await updateTitle(stylePropertyTreeElement);

          assert.exists(stylePropertyTreeElement.valueElement);
          assert.isNull(stylePropertyTreeElement.valueElement.querySelector('.color-mix-swatch'));
          assert.lengthOf(stylePropertyTreeElement.valueElement.querySelectorAll('devtools-color-swatch'), 3);
        }
      });

      it('supports evaluation during tracing with a light-dark argument', async () => {
        const colorSchemeSpy =
            sinon.spy(Elements.StylePropertyTreeElement.LightDarkColorRenderer.prototype, 'applyColorScheme');
        const property = addProperty('color', 'color-mix(in srgb, light-dark(red, blue), green)');
        connection.setHandler('CSS.resolveValues', null);
        connection.setSuccessHandler('CSS.resolveValues',
                                     (request: Protocol.CSS.ResolveValuesRequest) =>
                                         ({results: request.values.map(v => v === property.value ? 'purple' : v)}));
        const matchedResult = property.parseValue(matchedStyles, new Map());

        const context =
            new Elements.PropertyRenderer.TracingContext(new Elements.PropertyRenderer.Highlighting(), false);
        assert.isTrue(context.nextEvaluation());
        const valueElement = Elements.PropertyRenderer.Renderer.renderValueElement(
            property, matchedResult,
            Elements.StylePropertyTreeElement.getPropertyRenderers(
                property.name, matchedStyles.nodeStyles()[0], stylesSidebarPane, matchedStyles, null, new Map(), null),
            context);
        renderElementIntoDOM(valueElement);
        await LegacyUI.Widget.Widget.allUpdatesComplete;

        const colorSwatch = valueElement.querySelector('devtools-color-swatch');
        assert.exists(colorSwatch);
        const setColorCall = spyCall(colorSwatch, 'setColor');

        assert.isTrue(await context.runAsyncEvaluations());
        await Promise.all(colorSchemeSpy.returnValues);
        assert.strictEqual((await setColorCall).args[0].asString(), '#800080');
        assert.strictEqual(valueElement.innerText, '#800080');
      });

      it('preserves intermediate trace steps for nested color-mix with a light-dark argument', async () => {
        const colorSchemeSpy =
            sinon.spy(Elements.StylePropertyTreeElement.LightDarkColorRenderer.prototype, 'applyColorScheme');
        const innerMix = 'color-mix(in srgb, red, blue)';
        const middleMix = `color-mix(in srgb, ${innerMix}, light-dark(red, blue))`;
        const outerMix = `color-mix(in srgb, ${middleMix}, yellow)`;
        const property = addProperty('color', outerMix);
        const resolvedValues = new Map([
          [innerMix, 'purple'],
          [middleMix, 'teal'],
          [outerMix, 'olive'],
        ]);
        connection.setHandler('CSS.resolveValues', null);
        connection.setSuccessHandler('CSS.resolveValues',
                                     (request: Protocol.CSS.ResolveValuesRequest) =>
                                         ({results: request.values.map(v => resolvedValues.get(v) ?? v)}));
        const matchedResult = property.parseValue(matchedStyles, new Map());
        const renderers = Elements.StylePropertyTreeElement.getPropertyRenderers(
            property.name, matchedStyles.nodeStyles()[0], stylesSidebarPane, matchedStyles, null, new Map(), null);

        const context =
            new Elements.PropertyRenderer.TracingContext(new Elements.PropertyRenderer.Highlighting(), false);

        assert.isTrue(context.nextEvaluation());
        const step1 =
            Elements.PropertyRenderer.Renderer.renderValueElement(property, matchedResult, renderers, context);
        renderElementIntoDOM(step1, {allowMultipleChildren: true});
        await LegacyUI.Widget.Widget.allUpdatesComplete;
        assert.isTrue(await context.runAsyncEvaluations());
        assert.strictEqual(step1.innerText,
                           'color-mix(in srgb, color-mix(in srgb, #800080, light-dark(red, blue)), yellow)');

        assert.isTrue(context.nextEvaluation());
        const step2 =
            Elements.PropertyRenderer.Renderer.renderValueElement(property, matchedResult, renderers, context);
        renderElementIntoDOM(step2, {allowMultipleChildren: true});
        await LegacyUI.Widget.Widget.allUpdatesComplete;
        assert.isTrue(await context.runAsyncEvaluations());
        assert.strictEqual(step2.innerText, 'color-mix(in srgb, #008080, yellow)');

        assert.isTrue(context.nextEvaluation());
        const step3 =
            Elements.PropertyRenderer.Renderer.renderValueElement(property, matchedResult, renderers, context);
        renderElementIntoDOM(step3, {allowMultipleChildren: true});
        await LegacyUI.Widget.Widget.allUpdatesComplete;
        assert.isTrue(await context.runAsyncEvaluations());
        assert.strictEqual(step3.innerText, '#808000');

        assert.isFalse(context.nextEvaluation());
        await Promise.all(colorSchemeSpy.returnValues);
      });

      it('supports tracing across var() substitutions', async () => {
        mockVariableMap['--a'] = addProperty('--a', 'red');
        const property = addProperty('color', 'color-mix(in srgb, var(--a), var(--missing, blue))');
        connection.setHandler('CSS.resolveValues', null);
        connection.setSuccessHandler(
            'CSS.resolveValues',
            (request: Protocol.CSS.ResolveValuesRequest) =>
                ({results: request.values.map(v => v === 'color-mix(in srgb, red, blue)' ? 'purple' : v)}));
        const matchedResult = property.parseValue(matchedStyles, new Map());
        assert.exists(matchedResult);
        const renderers = Elements.StylePropertyTreeElement.getPropertyRenderers(
            property.name, matchedStyles.nodeStyles()[0], stylesSidebarPane, matchedStyles, null, new Map(), null);

        const context = new Elements.PropertyRenderer.TracingContext(new Elements.PropertyRenderer.Highlighting(),
                                                                     false, 0, matchedResult);
        assert.isTrue(context.nextSubstitution());
        const substituted =
            Elements.PropertyRenderer.Renderer.renderValueElement(property, matchedResult, renderers, context);
        renderElementIntoDOM(substituted, {allowMultipleChildren: true});
        await LegacyUI.Widget.Widget.allUpdatesComplete;
        assert.exists(substituted.querySelector('.color-mix-swatch'));
        assert.isFalse(context.nextSubstitution());

        assert.isTrue(context.nextEvaluation());
        const evaluated =
            Elements.PropertyRenderer.Renderer.renderValueElement(property, matchedResult, renderers, context);
        renderElementIntoDOM(evaluated, {allowMultipleChildren: true});
        await LegacyUI.Widget.Widget.allUpdatesComplete;
        const colorSwatch = evaluated.querySelector('devtools-color-swatch');
        assert.exists(colorSwatch);
        const setColorCall = spyCall(colorSwatch, 'setColor');

        assert.isTrue(await context.runAsyncEvaluations());
        assert.strictEqual((await setColorCall).args[0].asString(), '#800080');
        assert.strictEqual(evaluated.innerText, '#800080');
      });

      it('supports tracing across attr() substitutions', async () => {
        const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
        node.id = 1 as Protocol.DOM.NodeId;
        node.getAttribute.callsFake(name => name === 'data-color' ? 'red' : undefined);
        const attrMatchedStyles = await getMatchedStylesWithBlankRule({cssModel, connection, node});
        const style = attrMatchedStyles.nodeStyles()[0];
        const property = new SDK.CSSProperty.CSSProperty(
            style, style.pastLastSourcePropertyIndex(), 'color',
            'color-mix(in srgb, attr(data-color type(<color>)), attr(data-missing type(<color>), blue))', true, false,
            true, false, '', undefined, []);
        style.allProperties().push(property);

        connection.setHandler('CSS.resolveValues', null);
        connection.setSuccessHandler(
            'CSS.resolveValues',
            (request: Protocol.CSS.ResolveValuesRequest) =>
                ({results: request.values.map(v => v === 'color-mix(in srgb, red, blue)' ? 'purple' : v)}));
        const matchedResult = property.parseValue(attrMatchedStyles, new Map());
        assert.exists(matchedResult);
        const renderers = Elements.StylePropertyTreeElement.getPropertyRenderers(
            property.name, style, stylesSidebarPane, attrMatchedStyles, null, new Map(), null);

        const context = new Elements.PropertyRenderer.TracingContext(new Elements.PropertyRenderer.Highlighting(),
                                                                     false, 0, matchedResult);
        assert.isTrue(context.nextSubstitution());
        const substituted =
            Elements.PropertyRenderer.Renderer.renderValueElement(property, matchedResult, renderers, context);
        renderElementIntoDOM(substituted, {allowMultipleChildren: true});
        await LegacyUI.Widget.Widget.allUpdatesComplete;
        assert.exists(substituted.querySelector('.color-mix-swatch'));
        assert.isFalse(context.nextSubstitution());

        assert.isTrue(context.nextEvaluation());
        const evaluated =
            Elements.PropertyRenderer.Renderer.renderValueElement(property, matchedResult, renderers, context);
        renderElementIntoDOM(evaluated, {allowMultipleChildren: true});
        await LegacyUI.Widget.Widget.allUpdatesComplete;
        const colorSwatch = evaluated.querySelector('devtools-color-swatch');
        assert.exists(colorSwatch);
        const setColorCall = spyCall(colorSwatch, 'setColor');

        assert.isTrue(await context.runAsyncEvaluations());
        assert.strictEqual((await setColorCall).args[0].asString(), '#800080');
        assert.strictEqual(evaluated.innerText, '#800080');
      });

      it('shows a value tracing tooltip on the var function', async () => {
        const stylePropertyTreeElement = getTreeElement('color', 'color-mix(in srgb, yellow, green)');
        await updateTitle(stylePropertyTreeElement);
        assert.exists(stylePropertyTreeElement.valueElement);
        const tooltip = stylePropertyTreeElement.valueElement.querySelector('devtools-tooltip');
        assert.exists(tooltip);
        const widget = tooltip.firstElementChild && LegacyUI.Widget.Widget.get(tooltip.firstElementChild);
        assert.instanceOf(widget, Elements.CSSValueTraceView.CSSValueTraceView);
      });
    });

    describe('animation-name', () => {
      it('should link-swatch be rendered for animation-name declaration', async () => {
        const stylePropertyTreeElement = getTreeElement('animation-name', 'first-keyframe');
        await updateTitle(stylePropertyTreeElement);

        const animationNameSwatch = stylePropertyTreeElement.valueElement?.querySelector<HTMLElement>('.link-swatch');
        assert.exists(animationNameSwatch);
      });

      it('should two link-swatches be rendered for animation-name declaration that contains two keyframe references',
         async () => {
           const stylePropertyTreeElement = getTreeElement('animation-name', 'first-keyframe, second-keyframe');
           await updateTitle(stylePropertyTreeElement);

           const animationNameSwatches =
               stylePropertyTreeElement.valueElement?.querySelectorAll<HTMLElement>('.link-swatch');
           assert.strictEqual(animationNameSwatches?.length, 2);
         });

      describe('jumping to animations panel', () => {
        let domModel: SDK.DOMModel.DOMModel;
        beforeEach(async () => {
          const target = createTarget();
          const domModelBeforeAssertion = target.model(SDK.DOMModel.DOMModel);
          assert.exists(domModelBeforeAssertion);
          domModel = domModelBeforeAssertion;
        });

        it('should render a jump-to icon when the animation with the given name exists for the node', async () => {
          const stubAnimationGroup = sinon.createStubInstance(SDK.AnimationModel.AnimationGroup);
          const getAnimationGroupForAnimationStub =
              sinon.stub(SDK.AnimationModel.AnimationModel.prototype, 'getAnimationGroupForAnimation')
                  .resolves(stubAnimationGroup);
          const domNode = SDK.DOMModel.DOMNode.create(domModel, null, false, {
            nodeId: 1 as Protocol.DOM.NodeId,
            backendNodeId: 2 as Protocol.DOM.BackendNodeId,
            nodeType: Node.ELEMENT_NODE,
            nodeName: 'div',
            localName: 'div',
            nodeValue: '',
          });
          const stylePropertyTreeElement = getTreeElement('animation-name', 'first-keyframe, second-keyframe');
          sinon.stub(stylePropertyTreeElement, 'node').returns(domNode);

          await updateTitle(stylePropertyTreeElement);
          await Promise.all(getAnimationGroupForAnimationStub.returnValues);

          const jumpToIcon =
              stylePropertyTreeElement.valueElement?.querySelector('devtools-icon.open-in-animations-panel');
          assert.exists(jumpToIcon);
        });

        it('should clicking on the jump-to icon reveal the resolved animation group', async () => {
          const stubAnimationGroup = sinon.createStubInstance(SDK.AnimationModel.AnimationGroup);
          const revealerSpy = sinon.stub(Common.Revealer.RevealerRegistry.instance(), 'reveal');
          const getAnimationGroupForAnimationStub =
              sinon.stub(SDK.AnimationModel.AnimationModel.prototype, 'getAnimationGroupForAnimation')
                  .resolves(stubAnimationGroup);
          const domNode = SDK.DOMModel.DOMNode.create(domModel, null, false, {
            nodeId: 1 as Protocol.DOM.NodeId,
            backendNodeId: 2 as Protocol.DOM.BackendNodeId,
            nodeType: Node.ELEMENT_NODE,
            nodeName: 'div',
            localName: 'div',
            nodeValue: '',
          });
          const stylePropertyTreeElement = getTreeElement('animation-name', 'first-keyframe, second-keyframe');
          sinon.stub(stylePropertyTreeElement, 'node').returns(domNode);

          await updateTitle(stylePropertyTreeElement);
          await Promise.all(getAnimationGroupForAnimationStub.returnValues);

          const jumpToIcon =
              stylePropertyTreeElement.valueElement?.querySelector('devtools-icon.open-in-animations-panel');
          jumpToIcon?.dispatchEvent(new Event('mouseup'));
          assert.isTrue(
              revealerSpy.calledWith(stubAnimationGroup),
              'Common.Revealer.reveal is not called for the animation group');
        });

        it('should not render a jump-to icon when the animation with the given name does not exist for the node',
           async () => {
             const getAnimationGroupForAnimationStub =
                 sinon.stub(SDK.AnimationModel.AnimationModel.prototype, 'getAnimationGroupForAnimation')
                     .resolves(null);
             const domNode = SDK.DOMModel.DOMNode.create(domModel, null, false, {
               nodeId: 1 as Protocol.DOM.NodeId,
               backendNodeId: 2 as Protocol.DOM.BackendNodeId,
               nodeType: Node.ELEMENT_NODE,
               nodeName: 'div',
               localName: 'div',
               nodeValue: '',
             });
             const stylePropertyTreeElement = getTreeElement('animation-name', 'first-keyframe, second-keyframe');
             sinon.stub(stylePropertyTreeElement, 'node').returns(domNode);

             await updateTitle(stylePropertyTreeElement);
             await Promise.all(getAnimationGroupForAnimationStub.returnValues);

             const jumpToIcon =
                 stylePropertyTreeElement.valueElement?.querySelector('devtools-icon.open-in-animations-panel');
             assert.notExists(jumpToIcon);
           });
      });
    });
  });

  it('applies the new style when the color format is changed', async () => {
    const stylePropertyTreeElement = getTreeElement('color', 'color(srgb .5 .5 1)');
    renderElementIntoDOM(stylePropertyTreeElement.listItemElement);
    const applyStyleTextStub = sinon.stub(stylePropertyTreeElement, 'applyStyleText');
    // Make sure we don't leave a dangling promise behind:
    const returnValue = (async () => {})();
    await returnValue;
    applyStyleTextStub.returns(returnValue);

    await updateTitle(stylePropertyTreeElement);

    const {valueElement} = stylePropertyTreeElement;
    assert.exists(valueElement);

    const swatch = valueElement.querySelector('devtools-color-swatch');
    assert.exists(swatch);

    const expectedColorString = swatch.color?.asString(Common.Color.Format.LAB);
    assert.exists(expectedColorString);
    assert.match(expectedColorString, /lab\([-.0-9]* [-.0-9]* [-.0-9]*\)/);

    const newColor = swatch.color?.as(Common.Color.Format.LAB);
    assert.isOk(newColor);
    swatch.dispatchEvent(new InlineEditor.ColorSwatch.ColorFormatChangedEvent(newColor));
    assert.deepEqual(stylePropertyTreeElement.renderedPropertyText(), `color: ${expectedColorString}`);

    sinon.assert.alwaysCalledWith(applyStyleTextStub, `color: ${expectedColorString}`, false);
  });

  describe('edits through the renderers', () => {
    // These tests change a property the way a user does: through the swatches and the editors they open. After every
    // edit they check the property text of the tree element, which is what gets applied to the style. Applying the style
    // is stubbed out, so nothing re-renders in between and the edits accumulate on a single tree element.
    //
    // The color picker looks up the shortcut of the eye dropper.
    setupActionRegistry();

    let applyStyleText:
        SinonStub<Parameters<Elements.StylePropertyTreeElement.StylePropertyTreeElement['applyStyleText']>,
                  Promise<void>>;
    let showPopover: SinonStub<Parameters<InlineEditor.SwatchPopoverHelper.SwatchPopoverHelper['show']>, void>;

    beforeEach(() => {
      applyStyleText =
          sinon.stub(Elements.StylePropertyTreeElement.StylePropertyTreeElement.prototype, 'applyStyleText').resolves();
      // Captures the editors instead of showing them.
      showPopover = sinon.stub(stylesSidebarPane.swatchPopoverHelper(), 'show');
    });

    // Closes the editor that was opened last, accepting its edits.
    function hideLastPopover(): void {
      const hide = showPopover.lastCall.args[2];
      assert.exists(hide);
      hide(true);
    }

    async function renderEditable(name: string, value: string) {
      const treeElement = getTreeElement(name, value);
      const valueElement = await updateTitle(treeElement);
      const check = (message: string, expected: string): void => {
        assert.strictEqual(treeElement.renderedPropertyText(), expected, message);
      };
      check('initial property text', `${name}: ${value}`);

      return {
        treeElement,
        valueElement,
        check,
        // Runs `action`, which edits the property with one of the editors, and checks that the edit is previewed.
        edit(message: string, expected: string, action: () => void): void {
          applyStyleText.resetHistory();
          action();
          check(message, expected);
          sinon.assert.alwaysCalledWith(applyStyleText, expected, false);
        },
        // Accepts the edits of an editor by closing it, which by default is the editor that was opened last.
        commit(expected: string, close = hideLastPopover): void {
          applyStyleText.resetHistory();
          close();
          sinon.assert.calledOnceWithExactly(applyStyleText, expected, true);
        },
      };
    }

    function openColorPicker(swatch: InlineEditor.ColorSwatch.ColorSwatch): ColorPicker.Spectrum.Spectrum {
      showPopover.resetHistory();
      const target = swatch.shadowRoot?.querySelector('.color-swatch-inner');
      assert.exists(target);
      dispatchClickEvent(target);
      sinon.assert.calledOnce(showPopover);
      const [spectrum] = showPopover.firstCall.args;
      assert.instanceOf(spectrum, ColorPicker.Spectrum.Spectrum);
      return spectrum;
    }

    function pickColor(swatch: InlineEditor.ColorSwatch.ColorSwatch, color: string): void {
      openColorPicker(swatch).element.dispatchEvent(new ColorPicker.Spectrum.ColorChangedEvent(color));
    }

    it('applies the edits of all color swatches and the bezier editor of a custom property', async () => {
      const colorSchemes =
          sinon.spy(Elements.StylePropertyTreeElement.LightDarkColorRenderer.prototype, 'applyColorScheme');
      // The parts of the value that the edits below replace, in order.
      const parts = [
        'red',
        'var(--a)',
        'light-dark(red, blue)',
        'contrast-color(black)',
        'color-mix(in srgb, red, blue)',
        'cubic-bezier(0.1, 0.2, 0.3, 0.4)',
      ];
      const text = () => `--x: ${parts.join(' ')}`;
      // The colors and the bezier editor are the only renderers that edit this value.
      const {valueElement, edit, commit} = await renderEditable('--x', parts.join(' '));
      await Promise.all(colorSchemes.returnValues);

      const swatches = valueElement.querySelectorAll('devtools-color-swatch');
      assert.lengthOf(swatches, 9);
      const [plain, variable, lightDark, light, dark, contrast, contrastArgument, mixFirst, mixSecond] = swatches;

      parts[0] = '#00ff00';
      edit('picking a plain color', text(), () => pickColor(plain, '#00ff00'));

      const hsl = plain.color?.as(Common.Color.Format.HSL);
      assert.exists(hsl);
      parts[0] = 'hsl(120deg 100% 50%)';
      edit('changing the format of a plain color', text(),
           () => plain.dispatchEvent(new InlineEditor.ColorSwatch.ColorFormatChangedEvent(hsl)));

      // The swatches of var() and the like represent the whole function, so picking a color replaces all of it.
      parts[1] = '#0000ff';
      edit('picking a color for var()', text(), () => pickColor(variable, '#0000ff'));

      parts[2] = 'light-dark(#ff00ff, blue)';
      edit('picking the light color of light-dark()', text(), () => pickColor(light, '#ff00ff'));
      parts[2] = 'light-dark(#ff00ff, #00ffff)';
      edit('picking the dark color of light-dark()', text(), () => pickColor(dark, '#00ffff'));
      parts[2] = '#123456';
      edit('picking a color for light-dark()', text(), () => pickColor(lightDark, '#123456'));

      parts[3] = 'contrast-color(#654321)';
      edit('picking the argument of contrast-color()', text(), () => pickColor(contrastArgument, '#654321'));
      parts[3] = '#abcdef';
      edit('picking a color for contrast-color()', text(), () => pickColor(contrast, '#abcdef'));

      parts[4] = 'color-mix(in srgb, #111111, blue)';
      edit('picking the first color of color-mix()', text(), () => pickColor(mixFirst, '#111111'));
      parts[4] = 'color-mix(in srgb, #111111, #222222)';
      edit('picking the second color of color-mix()', text(), () => pickColor(mixSecond, '#222222'));

      const bezierIcon = valueElement.querySelector('.bezier-swatch-icon');
      assert.exists(bezierIcon);
      showPopover.resetHistory();
      dispatchClickEvent(bezierIcon);
      sinon.assert.calledOnce(showPopover);
      const [bezierEditor] = showPopover.firstCall.args;
      assert.instanceOf(bezierEditor, InlineEditor.BezierEditor.BezierEditor);
      parts[5] = 'cubic-bezier(0.1, 0.7, 1, 0.1)';
      edit('changing the bezier curve', text(),
           () => bezierEditor.element.dispatchEvent(
               new InlineEditor.BezierEditor.BezierChangedEvent('cubic-bezier(0.1, 0.7, 1, 0.1)')));
      commit(text());
    });

    function openShadowEditor(swatch: HTMLElement): InlineEditor.CSSShadowEditor.CSSShadowEditor {
      showPopover.resetHistory();
      swatch.click();
      sinon.assert.calledOnce(showPopover);
      const [editor] = showPopover.firstCall.args;
      assert.instanceOf(editor, InlineEditor.CSSShadowEditor.CSSShadowEditor);
      return editor;
    }

    function typeIntoShadowEditor(editor: InlineEditor.CSSShadowEditor.CSSShadowEditor, input: 'x'|'y'|'blur'|'spread',
                                  value: string): void {
      const textInputs = editor.contentElement.querySelectorAll<HTMLInputElement>('.shadow-editor-text-input');
      const textInput = textInputs[['x', 'y', 'blur', 'spread'].indexOf(input)];
      assert.exists(textInput);
      textInput.value = value;
      textInput.dispatchEvent(new InputEvent('input', {data: value}));
    }

    it('applies the edits of the shadow editor, the hue and the colors of a box-shadow', async () => {
      mockVariableMap['--y-color'] = '2px red';
      // The parts of the value that the edits below replace, in order.
      const parts = ['10px 11px hsl(120deg, 50%, 25%)', '1px var(--y-color)'];
      const text = () => `box-shadow: ${parts.join(', ')}`;
      // The shadow renderer puts the text of the value together from the shadow editor and the renderers of the parts.
      const {valueElement, edit, commit} = await renderEditable('box-shadow', parts.join(', '));
      const [first, second] = valueElement.querySelectorAll<HTMLElement>('.css-shadow-swatch');
      assert.exists(first);
      assert.exists(second);

      const firstEditor = openShadowEditor(first);
      parts[0] = 'inset 10px 11px hsl(120deg, 50%, 25%)';
      edit('toggling inset', text(),
           () => firstEditor.contentElement.querySelector<HTMLElement>('.shadow-editor-button-right')?.click());
      parts[0] = 'inset 12px 11px hsl(120deg, 50%, 25%)';
      edit('changing the x offset', text(), () => typeIntoShadowEditor(firstEditor, 'x', '12px'));
      parts[0] = 'inset 12px 13px hsl(120deg, 50%, 25%)';
      edit('changing the y offset', text(), () => typeIntoShadowEditor(firstEditor, 'y', '13px'));
      parts[0] = 'inset 12px 13px 14px hsl(120deg, 50%, 25%)';
      edit('adding a blur radius', text(), () => typeIntoShadowEditor(firstEditor, 'blur', '14px'));
      parts[0] = 'inset 12px 13px 14px 15px hsl(120deg, 50%, 25%)';
      edit('adding a spread radius', text(), () => typeIntoShadowEditor(firstEditor, 'spread', '15px'));
      commit(text());

      // The shadow editor renders the colors of its shadow anew with every change, which discards edits made to them
      // before. In the app, opening the color picker closes the shadow editor, so the colors are only edited once the
      // shadow editor is done with the shadow here as well. For that reason, the swatches are looked up late.
      const angleElement = first.parentElement?.querySelector<HTMLElement>('.css-angle-widget');
      assert.exists(angleElement);
      const angle = LegacyUI.Widget.Widget.get(angleElement);
      assert.instanceOf(angle, Elements.CSSAngle.CSSAngle);
      parts[0] = 'inset 12px 13px 14px 15px hsl(200deg, 50%, 25%)';
      edit('changing the hue', text(),
           () => angle.updateAngle({value: 200, unit: Elements.CSSAngleUtils.AngleUnit.DEG}));

      const secondEditor = openShadowEditor(second);
      // Inserting the blur radius between the y offset and the color of --y-color expands the var().
      parts[1] = '1px 2px 3px red';
      edit('adding a blur radius to the second shadow', text(),
           () => typeIntoShadowEditor(secondEditor, 'blur', '3px'));
      commit(text());

      const color = second.parentElement?.querySelector('devtools-color-swatch');
      assert.exists(color);
      parts[1] = '1px 2px 3px #ff8000';
      edit('picking a color for the second shadow', text(), () => pickColor(color, '#ff8000'));
      commit(text());
    });

    it('applies the edits of the angles of a transform', async () => {
      // The parts of the value that the edits below replace, in order.
      const parts = ['45deg', '10deg'];
      const transform = () => `rotate(${parts[0]}) skew(${parts[1]})`;
      const text = () => `transform: ${transform()}`;
      // The angles are the only renderers that edit this value.
      const {valueElement, check, edit, commit} = await renderEditable('transform', transform());
      const [firstEl, secondEl] = valueElement.querySelectorAll<HTMLElement>('.css-angle-widget');
      const first = firstEl ? LegacyUI.Widget.Widget.get(firstEl) : undefined;
      const second = secondEl ? LegacyUI.Widget.Widget.get(secondEl) : undefined;
      assert.instanceOf(first, Elements.CSSAngle.CSSAngle);
      assert.instanceOf(second, Elements.CSSAngle.CSSAngle);
      const secondSwatch = secondEl.querySelector<HTMLElement>('.css-angle-swatch');
      assert.exists(secondSwatch);

      parts[0] = '180deg';
      edit('changing the first angle', text(),
           () => first.updateAngle({value: 180, unit: Elements.CSSAngleUtils.AngleUnit.DEG}));
      parts[1] = '90deg';
      edit('changing the second angle', text(),
           () => second.updateAngle({value: 90, unit: Elements.CSSAngleUtils.AngleUnit.DEG}));

      // Shift-clicking the swatch switches the angle to the next unit. Nothing is applied for that, the new unit becomes
      // part of the property with the next edit.
      parts[1] = '100grad';
      dispatchClickEvent(secondSwatch, {shiftKey: true});
      check('changing the unit of the second angle', text());

      // The second angle is edited in the new unit from now on, whereas the first angle keeps its unit.
      parts[1] = '200grad';
      edit('changing the second angle in the new unit', text(),
           () => second.updateAngle({value: 180, unit: Elements.CSSAngleUtils.AngleUnit.DEG}));
      parts[0] = '270deg';
      edit('changing the first angle again', text(),
           () => first.updateAngle({value: 270, unit: Elements.CSSAngleUtils.AngleUnit.DEG}));
      commit(text(), () => second.onPopoverToggled?.(false, second));
    });

    it('applies the edits of the angle and the colors of a gradient', async () => {
      // The parts of the value that the edits below replace, in order.
      const parts = ['45deg', 'red', 'blue'];
      const gradient = () => `linear-gradient(${parts.join(', ')})`;
      const text = () => `background: ${gradient()}`;
      // The angle and the colors are the only renderers that edit this value.
      const {valueElement, check, edit, commit} = await renderEditable('background', gradient());
      const angleEl = valueElement.querySelector<HTMLElement>('.css-angle-widget');
      assert.exists(angleEl);
      const angle = LegacyUI.Widget.Widget.get(angleEl);
      assert.instanceOf(angle, Elements.CSSAngle.CSSAngle);
      const angleSwatch = angleEl.querySelector<HTMLElement>('.css-angle-swatch');
      assert.exists(angleSwatch);
      const [first, second] = valueElement.querySelectorAll('devtools-color-swatch');
      assert.exists(first);
      assert.exists(second);

      parts[0] = '90deg';
      edit('changing the angle', text(),
           () => angle.updateAngle({value: 90, unit: Elements.CSSAngleUtils.AngleUnit.DEG}));

      // Shift-clicking the swatch switches the angle to the next unit. Nothing is applied for that, the new unit becomes
      // part of the property with the next edit.
      parts[0] = '100grad';
      dispatchClickEvent(angleSwatch, {shiftKey: true});
      check('changing the unit of the angle', text());

      // The angle is edited in the new unit from now on.
      parts[0] = '200grad';
      edit('changing the angle in the new unit', text(),
           () => angle.updateAngle({value: 180, unit: Elements.CSSAngleUtils.AngleUnit.DEG}));
      commit(text(), () => angle.onPopoverToggled?.(false, angle));

      parts[1] = '#ff8000';
      edit('picking the first color', text(), () => pickColor(first, '#ff8000'));
      parts[2] = '#8000ff';
      edit('picking the second color', text(), () => pickColor(second, '#8000ff'));
      commit(text());
    });

    it('applies the edits of the position area editor', async () => {
      // The position area editor is the only renderer that edits this value.
      const {treeElement, valueElement, edit, commit} = await renderEditable('position-area', 'bottom right');
      const section = treeElement.section();
      assert.exists(section);
      const icon = valueElement.querySelector('devtools-icon.position-area-swatch-icon');
      assert.exists(icon);
      showPopover.resetHistory();
      dispatchClickEvent(icon);
      sinon.assert.calledOnce(showPopover);
      const [editor] = showPopover.firstCall.args;
      assert.instanceOf(editor, InlineEditor.PositionAreaEditor.PositionAreaEditor);

      const selectArea = (area: string): void => {
        const parsed = InlineEditor.PositionAreaEditor.parsePositionArea(area);
        assert.exists(parsed);
        editor.dispatchEventToListeners(InlineEditor.PositionAreaEditor.Events.POSITION_AREA_CHANGED, parsed);
      };
      edit('selecting an area', 'position-area: top left', () => selectArea('top left'));
      edit('selecting another area', 'position-area: bottom center', () => selectArea('bottom center'));

      // The editor also edits the alignment of the element. That is not part of position-area, but done with properties
      // of their own, which get added to the same section.
      applyStyleText.resetHistory();
      editor.dispatchEventToListeners(InlineEditor.PositionAreaEditor.Events.PROPERTY_CHANGED,
                                      {propertyName: 'align-self', value: 'center'});
      sinon.assert.calledOnceWithExactly(applyStyleText, 'align-self: center', false);
      const [alignSelf] = section.propertiesTreeOutline.rootElement().children();
      assert.instanceOf(alignSelf, Elements.StylePropertyTreeElement.StylePropertyTreeElement);
      assert.strictEqual(alignSelf.property.name, 'align-self');
      sinon.assert.calledOn(applyStyleText, alignSelf);
      await applyStyleText.lastCall.returnValue;

      applyStyleText.resetHistory();
      editor.dispatchEventToListeners(InlineEditor.PositionAreaEditor.Events.PROPERTY_CHANGED,
                                      {propertyName: 'align-self', value: undefined});
      sinon.assert.calledOnceWithExactly(applyStyleText, '', false);
      sinon.assert.calledOn(applyStyleText, alignSelf);
      await applyStyleText.lastCall.returnValue;

      commit('position-area: bottom center');
    });

    it('initializes the position-area editor with the computed value when the authored value uses var()', async () => {
      mockVariableMap['--area'] = 'top left';
      const stylePropertyTreeElement = getTreeElement('position-area', 'var(--area)');
      await updateTitle(stylePropertyTreeElement);
      assert.exists(stylePropertyTreeElement.valueElement);

      const button = stylePropertyTreeElement.valueElement.querySelector<HTMLElement>('.position-area-swatch-icon');
      assert.exists(button);
      button.click();

      sinon.assert.calledOnce(showPopover);
      const editor = showPopover.firstCall.args[0];
      assert.instanceOf(editor, InlineEditor.PositionAreaEditor.PositionAreaEditor);
      assert.exists(editor.area);
      assert.strictEqual(InlineEditor.PositionAreaEditor.stringifyPositionArea(editor.area), 'top left');
      hideLastPopover();
    });
  });

  describe('Context menu', () => {
    const expectedHeaderSectionItemsLabels =
        ['Copy declaration', 'Copy property', 'Copy value', 'Copy rule', 'Copy declaration as JS'];
    const expectedClipboardSectionItemsLabels = ['Copy all declarations', 'Copy all declarations as JS'];
    const expectedFooterSectionItemsLabels = ['View computed value'];

    it('should create a context menu', () => {
      const verifySection = (expectedSectionItemLabels: string[], sectionItems: LegacyUI.ContextMenu.Item[]) => {
        const sectionItemLabels = sectionItems.map(item => item.buildDescriptor().label);
        assert.deepEqual(sectionItemLabels, expectedSectionItemLabels);
      };
      const stylePropertyTreeElement = getTreeElement('', '');
      const event = new CustomEvent('contextmenu');
      const contextMenu = stylePropertyTreeElement.createCopyContextMenu(event);

      const headerSection = contextMenu.headerSection();
      const clipboardSection = contextMenu.clipboardSection();
      const footerSection = contextMenu.footerSection();
      verifySection(expectedHeaderSectionItemsLabels, headerSection.items);
      verifySection(expectedClipboardSectionItemsLabels, clipboardSection.items);
      verifySection(expectedFooterSectionItemsLabels, footerSection.items);
    });
  });

  describe('CSS hints', () => {
    it('should create a hint for inline elements', () => {
      sinon.stub(stylesSidebarPane, 'node').returns({
        localName() {
          return 'span';
        },
        isSVGNode() {
          return false;
        },
      } as SDK.DOMModel.DOMNode);
      const stylePropertyTreeElement = getTreeElement('width', '100px');
      stylePropertyTreeElement.setComputedStyles(new Map([
        ['width', '100px'],
        ['display', 'inline'],
      ]));
      stylePropertyTreeElement.updateAuthoringHint();
      assert(stylePropertyTreeElement.listItemElement.classList.contains('inactive-property'),
             'CSS hint was not rendered.');
    });

    it('should not create a hint for SVG elements', () => {
      sinon.stub(stylesSidebarPane, 'node').returns({
        localName() {
          return 'rect';
        },
        isSVGNode() {
          return true;
        },
      } as SDK.DOMModel.DOMNode);
      const stylePropertyTreeElement = getTreeElement('width', '100px');
      stylePropertyTreeElement.setComputedStyles(new Map([
        ['width', '100px'],
        ['display', 'inline'],
      ]));
      stylePropertyTreeElement.updateAuthoringHint();
      assert.isNotOk(stylePropertyTreeElement.listItemElement.classList.contains('inactive-property'),
                     'CSS hint was rendered unexpectedly.');
    });
  });

  describe('Animation override hint', () => {
    beforeEach(() => {
      sinon.stub(LegacyUI.ViewManager.ViewManager.instance(), 'isViewVisible').returns(false);
    });

    it('should create a hint when property is overridden by animation and verify tooltip content', () => {
      const stylePropertyTreeElement = getTreeElement('opacity', '0.5');
      sinon.stub(matchedStyles, 'isPropertyOverriddenByAnimation').returns(true);

      stylePropertyTreeElement.updateAnimationOverrideHint();

      const animationOverrideHintWrapper =
          stylePropertyTreeElement.listItemElement.querySelector('.animation-override-hint-wrapper');
      assert.exists(animationOverrideHintWrapper, 'Hint wrapper not found via .animation-override-hint-wrapper');

      const tooltip =
          stylePropertyTreeElement.listItemElement.querySelector<Tooltips.Tooltip.Tooltip>('devtools-tooltip');
      assert.exists(tooltip, 'Animation override tooltip not found');
    });

    it('should not create a hint when property is not overridden by animation', () => {
      const stylePropertyTreeElement = getTreeElement('opacity', '0.5');
      sinon.stub(matchedStyles, 'isPropertyOverriddenByAnimation').returns(false);

      stylePropertyTreeElement.updateAnimationOverrideHint();

      const hintWrapper = stylePropertyTreeElement.listItemElement.querySelector('.animation-override-hint-wrapper');
      assert.isNull(hintWrapper, 'Hint wrapper should not exist');
    });

    it('should not create a hint when property is overridden by animation but the animations panel is open', () => {
      (LegacyUI.ViewManager.ViewManager.instance().isViewVisible as sinon.SinonStub).returns(true);
      const stylePropertyTreeElement = getTreeElement('opacity', '0.5');
      sinon.stub(matchedStyles, 'isPropertyOverriddenByAnimation').returns(true);

      stylePropertyTreeElement.updateAnimationOverrideHint();

      const hintWrapper = stylePropertyTreeElement.listItemElement.querySelector('.animation-override-hint-wrapper');
      assert.isNull(hintWrapper, 'Hint wrapper should not exist');
    });

    it('should not create a hint when property is overridden by animation but the css-animations-only-when-animations-tab-open setting is disabled',
       () => {
         Common.Settings.Settings.instance()
             .resolve(SettingsUI.ElementsSettings.cssAnimationsOnlyWhenAnimationsTabOpenSettingDescriptor)
             .set(false);
         const stylePropertyTreeElement = getTreeElement('opacity', '0.5');
         sinon.stub(matchedStyles, 'isPropertyOverriddenByAnimation').returns(true);

         stylePropertyTreeElement.updateAnimationOverrideHint();

         const hintWrapper = stylePropertyTreeElement.listItemElement.querySelector('.animation-override-hint-wrapper');
         assert.isNull(hintWrapper, 'Hint wrapper should not exist');
       });
  });

  describe('custom-properties', () => {
    it('linkifies var functions to declarations', async () => {
      const cssCustomPropertyDef = addProperty('--prop', 'value');
      fakeComputeCSSVariable.callsFake((_, name) => name === '--prop' ? {
        value: 'computedvalue',
        declaration: new SDK.CSSMatchedStyles.CSSValueSource(cssCustomPropertyDef),
        fromFallback: false,
      } :
                                                                        null);
      const renderValueSpy = sinon.spy(Elements.PropertyRenderer.Renderer, 'renderValueElement');

      const stylePropertyTreeElement = getTreeElement('prop', 'var(--prop)');
      await updateTitle(stylePropertyTreeElement);

      const varSwatch = renderValueSpy.returnValues
                            .map(valueElement => Array.from(valueElement.querySelectorAll<HTMLElement>('.link-swatch')))
                            .flat()[0];
      assert.exists(varSwatch);
      const revealPropertySpy = sinon.spy(stylesSidebarPane, 'revealProperty');
      varSwatch.querySelector('button')?.click();
      sinon.assert.calledWith(revealPropertySpy, cssCustomPropertyDef);
    });

    it('linkifies property definition to registrations', async () => {
      const registration = sinon.createStubInstance(SDK.CSSMatchedStyles.CSSRegisteredProperty);
      sinon.stub(matchedStyles, 'getRegisteredProperty')
          .callsFake(name => name === '--prop' ? registration : undefined);
      fakeComputeCSSVariable.returns({
        value: 'computedvalue',
        declaration: new SDK.CSSMatchedStyles.CSSValueSource(sinon.createStubInstance(SDK.CSSProperty.CSSProperty)),
      });

      const stylePropertyTreeElement = getTreeElement('--prop', 'value');
      stylePropertyTreeElement.treeOutline = new LegacyUI.TreeOutline.TreeOutline();
      await updateTitle(stylePropertyTreeElement);

      const tooltip = stylePropertyTreeElement.listItemElement.querySelector('devtools-tooltip');
      assert.exists(tooltip);
      tooltip.showPopover();
      const popoverElement = tooltip.querySelector('.css-variable-value-view');
      assert.exists(popoverElement);
      const popoverContents = LegacyUI.Widget.Widget.get(popoverElement);
      assert.instanceOf(popoverContents, ElementsComponents.CSSVariableValueView.CSSVariableValueView);
      const {details} = popoverContents;
      assert.exists(details);

      const jumpToSectionSpy = sinon.spy(stylesSidebarPane, 'jumpToSection');
      details.goToDefinition();
      sinon.assert.calledOnceWithExactly(jumpToSectionSpy, '--prop',
                                         Elements.StylesSidebarPane.REGISTERED_PROPERTY_SECTION_NAME);
    });

    it('linkifies var functions to initial-value registrations', async () => {
      fakeComputeCSSVariable.returns({
        value: 'computedvalue',
        declaration: new SDK.CSSMatchedStyles.CSSValueSource(
            sinon.createStubInstance(SDK.CSSMatchedStyles.CSSRegisteredProperty, {propertyName: '--prop'})),
      });
      const renderValueSpy = sinon.spy(Elements.PropertyRenderer.Renderer, 'renderValueElement');

      const stylePropertyTreeElement = getTreeElement('prop', 'var(--prop)');
      await updateTitle(stylePropertyTreeElement);

      const varSwatch = renderValueSpy.returnValues
                            .map(valueElement => Array.from(valueElement.querySelectorAll<HTMLElement>('.link-swatch')))
                            .flat()[0];
      assert.exists(varSwatch);
      const jumpToPropertySpy = sinon.spy(stylesSidebarPane, 'jumpToProperty');
      varSwatch.querySelector('button')?.click();
      sinon.assert.calledWith(jumpToPropertySpy, 'initial-value', '--prop',
                              Elements.StylesSidebarPane.REGISTERED_PROPERTY_SECTION_NAME);
    });
  });

  describe('CSSVarSwatch', () => {
    it('should render a CSSVarSwatch for variable usage without fallback', async () => {
      const stylePropertyTreeElement = getTreeElement('color', 'var(--a)');
      await updateTitle(stylePropertyTreeElement);
      assert.exists(stylePropertyTreeElement.valueElement);

      const linkSwatch = stylePropertyTreeElement.valueElement?.querySelector<HTMLElement>('.link-swatch');
      assert.exists(linkSwatch);

      const cssVarSwatch = linkSwatch.parentElement;
      assert.exists(cssVarSwatch);

      assert.strictEqual(cssVarSwatch.innerText, 'var(--a)');
      assert.strictEqual(linkSwatch.innerText, '--a');
      assert.strictEqual(stylePropertyTreeElement.valueElement.innerText, 'var(--a)');
    });

    it('should render a CSSVarSwatch for variable usage with fallback', async () => {
      const stylePropertyTreeElement = getTreeElement('color', 'var(--not-existing, red)');
      await updateTitle(stylePropertyTreeElement);
      assert.exists(stylePropertyTreeElement.valueElement);

      const linkSwatch = stylePropertyTreeElement.valueElement?.querySelector<HTMLElement>('.link-swatch');
      assert.exists(linkSwatch);

      const cssVarSwatch = linkSwatch.parentElement;
      assert.exists(cssVarSwatch);

      assert.strictEqual(linkSwatch.innerText, '--not-existing');
      assert.strictEqual(cssVarSwatch.innerText, 'var(--not-existing, red)');
      assert.strictEqual(stylePropertyTreeElement.valueElement.innerText, 'var(--not-existing, red)');
    });

    it('should render a CSSVarSwatch for variable usage with a comma-containing fallback', async () => {
      const stylePropertyTreeElement = getTreeElement('font-family', 'var(--font, Arial, sans-serif)');
      await updateTitle(stylePropertyTreeElement);
      assert.exists(stylePropertyTreeElement.valueElement);

      const linkSwatch = stylePropertyTreeElement.valueElement?.querySelector<HTMLElement>('.link-swatch');
      assert.exists(linkSwatch);

      const cssVarSwatch = linkSwatch.parentElement;
      assert.exists(cssVarSwatch);

      assert.strictEqual(linkSwatch.innerText, '--font');
      assert.strictEqual(cssVarSwatch.innerText, 'var(--font, Arial, sans-serif)');
      assert.strictEqual(stylePropertyTreeElement.valueElement.innerText, 'var(--font, Arial, sans-serif)');
    });

    it('should render a CSSVarSwatch inside CSSVarSwatch for variable usage with another variable fallback',
       async () => {
         const stylePropertyTreeElement = getTreeElement('color', 'var(--not-existing, var(--a))');
         await updateTitle(stylePropertyTreeElement);
         assert.exists(stylePropertyTreeElement.valueElement);

         const [firstLinkSwatch, secondLinkSwatch] =
             stylePropertyTreeElement.valueElement?.querySelectorAll<HTMLElement>('.link-swatch');
         assert.exists(firstLinkSwatch);
         assert.exists(secondLinkSwatch);
         const cssVarSwatch = firstLinkSwatch.parentElement;
         assert.exists(cssVarSwatch);
         const insideCssVarSwatch = secondLinkSwatch.parentElement;
         assert.exists(insideCssVarSwatch);

         assert.strictEqual(stylePropertyTreeElement.valueElement.innerText, 'var(--not-existing, var(--a))');
         assert.strictEqual(firstLinkSwatch?.innerText, '--not-existing');
         assert.strictEqual(cssVarSwatch.innerText, 'var(--not-existing, var(--a))');
         assert.strictEqual(secondLinkSwatch?.innerText, '--a');
         assert.strictEqual(insideCssVarSwatch?.innerText, 'var(--a)');
       });

    it('should render a CSSVarSwatch inside CSSVarSwatch for variable usage with calc expression as fallback',
       async () => {
         const stylePropertyTreeElement = getTreeElement('color', 'var(--not-existing, calc(15px + 20px))');
         await updateTitle(stylePropertyTreeElement);
         assert.exists(stylePropertyTreeElement.valueElement);

         const linkSwatch = stylePropertyTreeElement.valueElement?.querySelector<HTMLElement>('.link-swatch');
         assert.exists(linkSwatch);
         const cssVarSwatch = linkSwatch.parentElement;
         assert.exists(cssVarSwatch);
         assert.exists(stylePropertyTreeElement.valueElement);

         assert.strictEqual(stylePropertyTreeElement.valueElement.innerText, 'var(--not-existing, calc(15px + 20px))');
         assert.strictEqual(linkSwatch?.innerText, '--not-existing');
         assert.strictEqual(cssVarSwatch.innerText, 'var(--not-existing, calc(15px + 20px))');
       });

    it('should render a CSSVarSwatch inside CSSVarSwatch for variable usage with color and also a color swatch',
       async () => {
         for (const varName of ['--a', '--not-existing']) {
           const stylePropertyTreeElement = getTreeElement('color', `var(${varName}, var(--blue))`);
           await updateTitle(stylePropertyTreeElement);
           assert.exists(stylePropertyTreeElement.valueElement);

           const colorSwatch = stylePropertyTreeElement.valueElement?.querySelector('devtools-color-swatch');
           assert.exists(colorSwatch);
           assert.isTrue(InlineEditor.ColorSwatch.ColorSwatch.isColorSwatch(colorSwatch));

           const linkSwatch = stylePropertyTreeElement.valueElement?.querySelector<HTMLElement>('.link-swatch');
           assert.exists(linkSwatch);
           const cssVarSwatch = linkSwatch.parentElement;
           assert.exists(cssVarSwatch);
           assert.exists(stylePropertyTreeElement.valueElement);

           assert.strictEqual(stylePropertyTreeElement.valueElement.innerText, `var(${varName}, var(--blue))`);
           assert.strictEqual(linkSwatch?.innerText, varName);
           assert.strictEqual(cssVarSwatch.innerText, `var(${varName}, var(--blue))`);
           stylePropertyTreeElement.valueElement.remove();
         }
       });

    it('should render CSSVarSwatches for multiple var() usages in the same property declaration', async () => {
      const stylePropertyTreeElement = getTreeElement('--shadow', 'var(--a) var(--b)');
      await updateTitle(stylePropertyTreeElement);

      const cssVarSwatches = stylePropertyTreeElement.valueElement?.querySelectorAll<HTMLElement>('.link-swatch');
      assert.strictEqual(cssVarSwatches?.length, 2);
    });

    it('connects nested color swatches', async () => {
      const stylePropertyTreeElement = getTreeElement('color', 'var(--void, red)');
      await updateTitle(stylePropertyTreeElement);
      assert.exists(stylePropertyTreeElement.valueElement);

      const linkSwatch = stylePropertyTreeElement.valueElement?.querySelector<HTMLElement>('.link-swatch');
      assert.exists(linkSwatch);
      const cssVarSwatch = linkSwatch.parentElement;
      assert.exists(cssVarSwatch);

      const outerColorSwatch = stylePropertyTreeElement.valueElement?.querySelector('devtools-color-swatch');
      assert.exists(outerColorSwatch);
      const innerColorSwatch = cssVarSwatch.querySelector('devtools-color-swatch');
      assert.exists(innerColorSwatch);
      assert.notStrictEqual(outerColorSwatch, innerColorSwatch);
      const color = new Common.Color.Lab(1, 0, 0, null, undefined);
      innerColorSwatch.setColor(color);
      assert.strictEqual(outerColorSwatch.color, color);
    });

    it('only connects nested color swatches if the fallback is actually taken', async () => {
      const stylePropertyTreeElement = getTreeElement('color', 'var(--blue, red)');
      await updateTitle(stylePropertyTreeElement);
      assert.exists(stylePropertyTreeElement.valueElement);

      const linkSwatch = stylePropertyTreeElement.valueElement?.querySelector<HTMLElement>('.link-swatch');
      assert.exists(linkSwatch);
      const cssVarSwatch = linkSwatch.parentElement;
      assert.exists(cssVarSwatch);

      const outerColorSwatch = stylePropertyTreeElement.valueElement?.querySelector('devtools-color-swatch');
      assert.exists(outerColorSwatch);
      const innerColorSwatch = cssVarSwatch.querySelector('devtools-color-swatch');
      assert.exists(innerColorSwatch);
      assert.notStrictEqual(outerColorSwatch, innerColorSwatch);
      const color = new Common.Color.Lab(1, 0, 0, null, undefined);
      innerColorSwatch.setColor(color);
      assert.strictEqual(outerColorSwatch.color?.asString(), 'blue');
    });
  });

  describe('VariableRenderer', () => {
    it('computes the text for var()s correctly', async () => {
      async function matchProperty(value: string, name = 'color') {
        addProperty('--blue', 'blue');
        const stylePropertyTreeElement = getTreeElement(name, value);

        const ast =
            SDK.CSSPropertyParser.tokenizeDeclaration(stylePropertyTreeElement.name, stylePropertyTreeElement.value);
        assert.exists(ast);
        const matching = SDK.CSSPropertyParser.BottomUpTreeMatching.walk(
            ast, [new SDK.CSSPropertyParserMatchers.VariableMatcher(stylePropertyTreeElement.matchedStyles(),
                                                                    stylePropertyTreeElement.property.ownerStyle)]);

        const res = {
          hasUnresolvedVars: matching.hasUnresolvedSubstitutions(ast.tree),
          computedText: matching.getComputedText(ast.tree),
        };
        return res;
      }

      assert.deepEqual(await matchProperty('var( --blue    )'),
                       {hasUnresolvedVars: false, computedText: 'color: blue'});
      assert.deepEqual(await matchProperty('var(--no, var(--blue))'),
                       {hasUnresolvedVars: false, computedText: 'color: blue'});
      assert.deepEqual(await matchProperty('pre var(--no) post'),
                       {hasUnresolvedVars: true, computedText: 'color: pre var(--no) post'});
      assert.deepEqual(await matchProperty('var(--no, var(--no2))'),
                       {hasUnresolvedVars: true, computedText: 'color: var(--no, var(--no2))'});
      assert.deepEqual(await matchProperty(''), {hasUnresolvedVars: false, computedText: 'color:'});
    });

    it('layers correctly with the font renderer', async () => {
      const stylePropertyTreeElement = getTreeElement('font-size', 'calc(1 + var(--no))');
      await updateTitle(stylePropertyTreeElement);
      assert.exists(stylePropertyTreeElement.valueElement?.querySelector<HTMLElement>('.link-swatch'));
    });

    it('shows a value tracing tooltip on the var function', async () => {
      const stylePropertyTreeElement = getTreeElement('color', 'var(--blue)');
      await updateTitle(stylePropertyTreeElement);
      assert.exists(stylePropertyTreeElement.valueElement);
      const tooltip = stylePropertyTreeElement.valueElement.querySelector('devtools-tooltip');
      assert.exists(tooltip);
      const widget = tooltip.firstElementChild && LegacyUI.Widget.Widget.get(tooltip.firstElementChild);
      assert.instanceOf(widget, Elements.CSSValueTraceView.CSSValueTraceView);
    });

    it('does not render inside function rules', async () => {
      const stylePropertyTreeElement = await getTreeElementForFunctionRule('--func', 'var(--b)');
      await updateTitle(stylePropertyTreeElement);
      assert.notExists(stylePropertyTreeElement.valueElement?.querySelector<HTMLElement>('.link-swatch'));
    });

    it('retains empty fallbacks', async () => {
      const stylePropertyTreeElement = getTreeElement('color', 'var(--blue,)');
      // We need the list element in the DOM Because applyStyleText checks that
      // the node is attached before attempting to update the text.
      renderElementIntoDOM(stylePropertyTreeElement.listItemElement, {allowMultipleChildren: true});
      await updateTitle(stylePropertyTreeElement);
      assert.exists(stylePropertyTreeElement.valueElement);
      assert.strictEqual(stylePropertyTreeElement.renderedPropertyText(), 'color: var(--blue,)');
    });

    it('renders color swatches for custom properties resolving to relative or color-mix() colors', async () => {
      const relativeColor = 'oklch(from oklch(0.6 0.2 250) calc(l - 0.25) c h)';
      const colorMix = 'color-mix(in oklch, oklch(0.6 0.2 250) 15%, white)';
      mockVariableMap['--color2'] = relativeColor;
      mockVariableMap['--bg'] = colorMix;
      const requests: Protocol.CSS.ResolveValuesRequest[] = [];
      connection.setHandler('CSS.resolveValues', null);
      connection.setSuccessHandler('CSS.resolveValues', (request: Protocol.CSS.ResolveValuesRequest) => {
        requests.push(request);
        return {
          results: request.values.map(v => v === relativeColor ? 'oklch(0.35 0.2 250)' :
                                          v === colorMix       ? 'oklch(0.94 0.03 250)' :
                                                                 v),
        };
      });
      const cssModel = stylesSidebarPane.cssModel();
      assert.exists(cssModel);
      const resolveValuesSpy = sinon.spy(cssModel, 'resolveValues');

      const colorElement = getTreeElement('color', 'var(--color2)');
      const borderElement = getTreeElement('border', '2px solid var(--bg)');
      const aliasElement = getTreeElement('--alias', 'var(--color2)');
      await updateTitle(colorElement);
      const varSpanBefore = colorElement.valueElement?.querySelector('span');
      assert.exists(varSpanBefore);
      await updateTitle(borderElement);
      await updateTitle(aliasElement);
      await Promise.all(resolveValuesSpy.returnValues);
      await LegacyUI.Widget.Widget.allUpdatesComplete;

      assert.strictEqual(colorElement.valueElement?.querySelector('devtools-color-swatch')?.color?.asString(),
                         'oklch(0.35 0.2 250)');
      assert.strictEqual(colorElement.valueElement?.querySelector('span'), varSpanBefore);
      assert.strictEqual(borderElement.valueElement?.querySelector('devtools-color-swatch')?.color?.asString(),
                         'oklch(0.94 0.03 250)');
      assert.strictEqual(aliasElement.valueElement?.querySelector('devtools-color-swatch')?.color?.asString(),
                         'oklch(0.35 0.2 250)');
      // Custom properties resolve with propertyName: undefined so registered universal-syntax variables still evaluate.
      assert.isUndefined(requests.at(-1)?.propertyName);
    });

    it('skips resolveValues for non-color properties and non-color functions', async () => {
      mockVariableMap['--calc'] = 'calc(10px + 20px)';
      const cssModel = stylesSidebarPane.cssModel();
      assert.exists(cssModel);
      const resolveValuesSpy = sinon.spy(cssModel, 'resolveValues');

      const widthElement = getTreeElement('width', 'var(--calc)');
      await updateTitle(widthElement);
      const customCalcElement = getTreeElement('--other', 'var(--calc)');
      await updateTitle(customCalcElement);
      await LegacyUI.Widget.Widget.allUpdatesComplete;

      sinon.assert.notCalled(resolveValuesSpy);
      assert.notExists(widthElement.valueElement?.querySelector('devtools-color-swatch'));
      assert.notExists(customCalcElement.valueElement?.querySelector('devtools-color-swatch'));
    });

    it('skips color swatches when a dynamic function resolves to a non-color value', async () => {
      mockVariableMap['--cond'] = 'if(style(--x: 1): 10px; else: 20px)';
      connection.setHandler('CSS.resolveValues', null);
      connection.setSuccessHandler(
          'CSS.resolveValues',
          (request: Protocol.CSS.ResolveValuesRequest) => ({results: request.values.map(() => '10px')}));
      const cssModel = stylesSidebarPane.cssModel();
      assert.exists(cssModel);
      const resolveValuesSpy = sinon.spy(cssModel, 'resolveValues');

      const customCondElement = getTreeElement('--other', 'var(--cond)');
      await updateTitle(customCondElement);
      await Promise.all(resolveValuesSpy.returnValues);
      await LegacyUI.Widget.Widget.allUpdatesComplete;

      sinon.assert.calledOnce(resolveValuesSpy);
      assert.notExists(customCondElement.valueElement?.querySelector('devtools-color-swatch'));
    });
  });

  describe('VariableNameRenderer', () => {
    it('creates links for style queries in if() correctly', async () => {
      addProperty('--b', '3');
      const stylePropertyTreeElement = getTreeElement('color', 'if(style(--b: 3): red)');

      await updateTitle(stylePropertyTreeElement);
      assert.exists(stylePropertyTreeElement.valueElement?.querySelector<HTMLElement>('.link-swatch'));
    });

    it('does not render inside function rules', async () => {
      const stylePropertyTreeElement = await getTreeElementForFunctionRule('--func', 'if(style(--b: 3): red)');
      await updateTitle(stylePropertyTreeElement);
      assert.notExists(stylePropertyTreeElement.valueElement?.querySelector<HTMLElement>('.link-swatch'));
    });
  });

  describe('AttributeRenderer', () => {
    async function getAttrTreeElement(value: string, attributes: Record<string, string> = {}) {
      const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      node.id = 1 as Protocol.DOM.NodeId;
      node.getAttribute.callsFake(name => attributes[name]);
      const attrMatchedStyles = await getMatchedStylesWithBlankRule({cssModel, connection, node});
      const style = attrMatchedStyles.nodeStyles()[0];
      const property = new SDK.CSSProperty.CSSProperty(style, style.pastLastSourcePropertyIndex(), 'color', value, true,
                                                       false, true, false, '', undefined, []);
      style.allProperties().push(property);
      const section = new Elements.StylePropertiesSection.StylePropertiesSection(
          new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel), attrMatchedStyles, property.ownerStyle,
          0, null, null, null);
      return new Elements.StylePropertyTreeElement.StylePropertyTreeElement({
        stylesContainer: stylesSidebarPane,
        section,
        matchedStyles: attrMatchedStyles,
        property,
        isShorthand: false,
        inherited: false,
        overloaded: false,
        newProperty: true,
      });
    }

    it('connects nested color swatches when the fallback is taken', async () => {
      const stylePropertyTreeElement = await getAttrTreeElement('attr(data-missing type(<color>), red)');
      await updateTitle(stylePropertyTreeElement);
      assert.exists(stylePropertyTreeElement.valueElement);

      const linkSwatch = stylePropertyTreeElement.valueElement.querySelector<HTMLElement>('.link-swatch');
      assert.exists(linkSwatch);
      const attrSwatch = linkSwatch.parentElement;
      assert.exists(attrSwatch);

      const outerColorSwatch = stylePropertyTreeElement.valueElement.querySelector('devtools-color-swatch');
      assert.exists(outerColorSwatch);
      const innerColorSwatch = attrSwatch.querySelector('devtools-color-swatch');
      assert.exists(innerColorSwatch);
      assert.notStrictEqual(outerColorSwatch, innerColorSwatch);
      const color = new Common.Color.Lab(1, 0, 0, null, undefined);
      innerColorSwatch.setColor(color);
      assert.strictEqual(outerColorSwatch.color, color);
    });

    it('only connects nested color swatches if the fallback is actually taken', async () => {
      const stylePropertyTreeElement =
          await getAttrTreeElement('attr(data-color type(<color>), red)', {'data-color': 'blue'});
      await updateTitle(stylePropertyTreeElement);
      assert.exists(stylePropertyTreeElement.valueElement);

      const linkSwatch = stylePropertyTreeElement.valueElement.querySelector<HTMLElement>('.link-swatch');
      assert.exists(linkSwatch);
      const attrSwatch = linkSwatch.parentElement;
      assert.exists(attrSwatch);

      const outerColorSwatch = stylePropertyTreeElement.valueElement.querySelector('devtools-color-swatch');
      assert.exists(outerColorSwatch);
      const innerColorSwatch = attrSwatch.querySelector('devtools-color-swatch');
      assert.exists(innerColorSwatch);
      assert.notStrictEqual(outerColorSwatch, innerColorSwatch);
      const color = new Common.Color.Lab(1, 0, 0, null, undefined);
      innerColorSwatch.setColor(color);
      assert.strictEqual(outerColorSwatch.color?.asString(), 'blue');
    });

    it('renders a color swatch for attr() resolving to a relative color', async () => {
      const relativeColor = 'oklch(from oklch(0.6 0.2 250) calc(l - 0.25) c h)';
      connection.setHandler('CSS.resolveValues', null);
      connection.setSuccessHandler(
          'CSS.resolveValues',
          (request: Protocol.CSS.ResolveValuesRequest) =>
              ({results: request.values.map(v => v === relativeColor ? 'oklch(0.35 0.2 250)' : v)}));
      const stylesCssModel = stylesSidebarPane.cssModel();
      assert.exists(stylesCssModel);
      const resolveValuesSpy = sinon.spy(stylesCssModel, 'resolveValues');

      const stylePropertyTreeElement =
          await getAttrTreeElement('attr(data-color type(<color>))', {'data-color': relativeColor});
      await updateTitle(stylePropertyTreeElement);
      await Promise.all(resolveValuesSpy.returnValues);
      await LegacyUI.Widget.Widget.allUpdatesComplete;

      assert.strictEqual(
          stylePropertyTreeElement.valueElement?.querySelector('devtools-color-swatch')?.color?.asString(),
          'oklch(0.35 0.2 250)');
    });
  });

  describe('ColorRenderer', () => {
    it('correctly renders children of the color swatch', async () => {
      const value = 'rgb(255, var(--zero), var(--zero))';
      const stylePropertyTreeElement = getTreeElement('color', value);
      await updateTitle(stylePropertyTreeElement);
      assert.exists(stylePropertyTreeElement.valueElement);

      assert.strictEqual(stylePropertyTreeElement.valueElement?.innerText, value);
      const colorSwatch = stylePropertyTreeElement.valueElement?.querySelector('devtools-color-swatch');
      assert.exists(colorSwatch);
      assert.strictEqual(colorSwatch.color?.asString(Common.Color.Format.HEX), '#ff0000');

      const varSwatches = stylePropertyTreeElement.valueElement?.querySelectorAll<HTMLElement>('.link-swatch');
      assert.exists(varSwatches);
      assert.lengthOf(varSwatches, 2);
    });

    it('connects correctly with an inner angle swatch', async () => {
      const stylePropertyTreeElement = getTreeElement('color', 'hsl(120deg, 50%, 25%)');
      await updateTitle(stylePropertyTreeElement);
      const colorSwatch = stylePropertyTreeElement.valueElement?.querySelector('devtools-color-swatch');
      assert.exists(stylePropertyTreeElement.valueElement);

      assert.exists(colorSwatch);
      assert.strictEqual(colorSwatch.color?.asString(Common.Color.Format.HSL), 'hsl(120deg 50% 25%)');
      const eventHandler = sinon.stub<[InlineEditor.ColorSwatch.ColorChangedEvent]>();
      colorSwatch.addEventListener(InlineEditor.ColorSwatch.ColorChangedEvent.eventName, eventHandler);

      const angleEl = stylePropertyTreeElement.valueElement?.querySelector<HTMLElement>('.css-angle-widget');
      assert.exists(angleEl);
      const angleSwatch = LegacyUI.Widget.Widget.get(angleEl);
      assert.instanceOf(angleSwatch, Elements.CSSAngle.CSSAngle);
      angleSwatch.updateAngle({value: 130, unit: Elements.CSSAngleUtils.AngleUnit.DEG});
      assert.strictEqual(colorSwatch.color?.asString(Common.Color.Format.HSL), 'hsl(130deg 50% 25%)');
      sinon.assert.calledOnce(eventHandler);
      assert.strictEqual(eventHandler.args[0][0].data.color, colorSwatch.color);
    });

    it('renders relative colors', async () => {
      const stylePropertyTreeElement = getTreeElement('color', 'hsl(    from var(--blue) h calc(s/2) l / alpha)');
      await updateTitle(stylePropertyTreeElement);
      const colorSwatch = stylePropertyTreeElement.valueElement?.querySelector('devtools-color-swatch');
      assert.isOk(colorSwatch);
      assert.isOk(colorSwatch.color);
      assert.strictEqual(colorSwatch?.color?.asString(Common.Color.Format.HSL), 'hsl(240deg 50% 50%)');
    });

    it('does not render relative colors if property text is invalid', async () => {
      const invalidColor = 'hsl(    from var(--zero) h calc(s/2) l / alpha)';
      const stylePropertyTreeElement = getTreeElement('color', invalidColor);
      await updateTitle(stylePropertyTreeElement);
      const colorSwatch = stylePropertyTreeElement.valueElement?.querySelector('devtools-color-swatch');
      assert.isNull(colorSwatch);
    });

    it('correctly renders currentcolor', async () => {
      const stylePropertyTreeElement = getTreeElement('background-color', 'currentcolor');
      stylePropertyTreeElement.setComputedStyles(new Map([['color', 'red']]));
      await updateTitle(stylePropertyTreeElement);
      const colorSwatch = stylePropertyTreeElement.valueElement?.querySelector('devtools-color-swatch');
      assert.isOk(colorSwatch);
      assert.isOk(colorSwatch.color);
      assert.strictEqual(colorSwatch?.color?.asString(), 'red');
    });

    it('renders relative colors using currentcolor', async () => {
      const stylePropertyTreeElement = getTreeElement('color', 'hsl(from currentcolor h calc(s/2) l / alpha)');
      stylePropertyTreeElement.setComputedStyles(new Map([['color', 'blue']]));
      await updateTitle(stylePropertyTreeElement);
      const colorSwatch = stylePropertyTreeElement.valueElement?.querySelector('devtools-color-swatch');
      assert.isOk(colorSwatch);
      assert.isOk(colorSwatch.color);
      assert.strictEqual(colorSwatch?.color?.asString(Common.Color.Format.HSL), 'hsl(240deg 50% 50%)');
    });

    it('renders fallbacks correctly when the color fails to parse', async () => {
      const stylePropertyTreeElement = getTreeElement('color', 'lch(50 min(1, 8) 8deg)');
      await updateTitle(stylePropertyTreeElement);
      const angle = stylePropertyTreeElement.valueElement?.querySelector('.css-angle-widget');
      assert.exists(angle);
    });

    it('shows a value tracing tooltip on color functions', async () => {
      for (const property of ['rgb(255 0 0)', 'color(srgb 0.5 0.5 0.5)', 'oklch(from purple calc(l * 2) c h)']) {
        const stylePropertyTreeElement = getTreeElement('color', property);
        await updateTitle(stylePropertyTreeElement);
        assert.exists(stylePropertyTreeElement.valueElement);
        const tooltip = stylePropertyTreeElement.valueElement.querySelector('devtools-tooltip');
        assert.exists(tooltip);
        const widget = tooltip.firstElementChild && LegacyUI.Widget.Widget.get(tooltip.firstElementChild);
        assert.instanceOf(widget, Elements.CSSValueTraceView.CSSValueTraceView);
        stylePropertyTreeElement.valueElement.remove();
      }
    });
  });

  describe('RelativeColorChannelRenderer', () => {
    it('provides a tooltip for relative color channels', async () => {
      const stylePropertyTreeElement = getTreeElement('color', 'rgb(from #ff0c0c calc(r / 2) g b)');
      await updateTitle(stylePropertyTreeElement);

      const tooltips = stylePropertyTreeElement.valueElement?.querySelectorAll(
          'devtools-tooltip:not([jslogcontext="elements.css-value-trace"])');
      assert.exists(tooltips);
      assert.lengthOf(tooltips, 3);
      assert.deepEqual(Array.from(tooltips).map(tooltip => tooltip.textContent), ['1.000', '0.047', '0.047']);
    });

    it('evaluates relative color channels during tracing', async () => {
      connection.setHandler('CSS.resolveValues', null);
      connection.setSuccessHandler('CSS.resolveValues',
                                   (request: Protocol.CSS.ResolveValuesRequest) =>
                                       ({results: request.values.map(v => v === 'calc(1.000 / 2)' ? '0.5' : '')}));
      const property = addProperty('color', 'rgb(from #ff0c0c calc(r / 2) g b)');

      const {promise, resolve} = Promise.withResolvers<void>();
      const view = sinon.stub<Parameters<Elements.CSSValueTraceView.View>>().callsFake(() => resolve());
      void new Elements.CSSValueTraceView.CSSValueTraceView(undefined, view)
          .showTrace(property, null, matchedStyles, new Map(),
                     Elements.StylePropertyTreeElement.getPropertyRenderers(
                         property.name, property.ownerStyle, stylesSidebarPane, matchedStyles, null, new Map(), null),
                     false, 0, false);

      await promise;

      const {evaluations} = view.args[0][0];

      assert.deepEqual(evaluations.flat().map(line => {
        const div = document.createElement('div');
        render(line, div);
        return div.textContent;
      }),
                       [
                         'rgb(from #ff0c0c calc(1.000 / 2) 0.047 0.047)',
                         'rgb(from #ff0c0c 0.5 0.047 0.047)',
                         '#800c0c',
                       ]);
    });
  });

  describe('BezierRenderer', () => {
    it('renders the easing function swatch', async () => {
      const stylePropertyTreeElement = getTreeElement('animation-timing-function', 'ease-out');
      await updateTitle(stylePropertyTreeElement);
      assert.instanceOf(stylePropertyTreeElement.valueElement?.firstElementChild?.firstElementChild?.firstElementChild,
                        Icon);
    });
  });

  describe('UrlRenderer', () => {
    it('linkifies and unescapes urls', async () => {
      const stylePropertyTreeElement = getTreeElement('--url', 'url(devtools:\\/\\/abc)');
      await updateTitle(stylePropertyTreeElement);

      assert.strictEqual(stylePropertyTreeElement.valueElement?.innerText, 'url(devtools://abc)');
    });
  });

  describe('StringRenderer', () => {
    it('unescapes strings', async () => {
      const stylePropertyTreeElement = getTreeElement('content', '"\\2716"');
      const valueElement = await updateTitle(stylePropertyTreeElement);

      assert.strictEqual(valueElement.querySelector<HTMLElement>(':scope > devtools-widget > span')?.title, '"\u2716"');
    });
  });

  describe('ShadowRenderer', () => {
    it('parses shadows correctly', async () => {
      const parseShadow = async (property: string, value: string, success: boolean) => {
        const stylePropertyTreeElement = getTreeElement(property, value);
        const valueElement = await updateTitle(stylePropertyTreeElement);

        // The value widget is the first child of the value element, and the shadow widget is its first child.
        const swatchEl = valueElement.firstElementChild?.firstElementChild?.firstElementChild;
        assert.strictEqual(Boolean(swatchEl?.classList.contains('css-shadow-swatch')), success);
        assert.strictEqual(valueElement.innerText, value);
      };

      const parseTextShadowSuccess = (value: string) => parseShadow('text-shadow', value, true);
      const parseTextShadowFailure = (value: string) => parseShadow('text-shadow', value, false);
      const parseBoxShadowSuccess = (value: string) => parseShadow('box-shadow', value, true);
      const parseBoxShadowFailure = (value: string) => parseShadow('box-shadow', value, false);

      await parseTextShadowSuccess('0 0');
      await parseTextShadowSuccess('1px 2px');
      await parseTextShadowSuccess('1px 2px black');
      await parseTextShadowSuccess('1px 2px 2px');
      await parseTextShadowSuccess('rgb(0, 0, 0) 1px 2px 2px');
      await parseTextShadowSuccess('1px 2px 2px rgb(0, 0, 0)');
      await parseTextShadowSuccess('1px 2px black, 0 0 #ffffff');
      await parseTextShadowSuccess('1px -2px black, 0 0 rgb(0, 0, 0), 3px 3.5px 3px');
      await parseTextShadowSuccess('1px -2px black, 0 0 rgb(0, 0, 0), 3px 3.5px 3px !important');
      await parseTextShadowSuccess('1px 2px black, , 0 0 #ffffff');

      await parseTextShadowFailure('');
      await parseTextShadowFailure('0');
      await parseTextShadowFailure('1 2 black !important');
      await parseTextShadowFailure('1px black 2px');
      await parseTextShadowFailure('1px 2px 2px 3px');
      await parseTextShadowFailure('inset 1px 2px 2px');
      await parseTextShadowFailure('red 1px 2px 2px red');
      await parseTextShadowFailure('1px 2px rgb(0, 0, 0) 2px');
      await parseTextShadowFailure('hello 1px 2px');
      await parseTextShadowFailure('1px 2px black 0 0 #ffffff');
      await parseTextShadowFailure('1px2px');
      await parseTextShadowFailure('1px 2pxrgb(0, 0, 0)');

      await parseBoxShadowSuccess('0 0');
      await parseBoxShadowSuccess('1px 2px');
      await parseBoxShadowSuccess('1px 2px black');
      await parseBoxShadowSuccess('1px 2px 2px');
      await parseBoxShadowSuccess('1px 2px 2px 3px');
      await parseBoxShadowSuccess('inset 1px 2px');
      await parseBoxShadowSuccess('1px 2px inset');
      await parseBoxShadowSuccess('INSET 1px 2px 2px 3px');
      await parseBoxShadowSuccess('rgb(0, 0, 0) 1px 2px 2px');
      await parseBoxShadowSuccess('inset rgb(0, 0, 0) 1px 2px 2px');
      await parseBoxShadowSuccess('inset 1px 2px 2px 3px rgb(0, 0, 0)');
      await parseBoxShadowSuccess('1px 2px 2px 3px rgb(0, 0, 0) inset');
      await parseBoxShadowSuccess('1px 2px black, inset 0 0 #ffffff');
      await parseBoxShadowSuccess('1px -2px black, inset 0 0 rgb(0, 0, 0), 3px 3.5px 3px 4px');
      await parseBoxShadowSuccess('1px 2px black, , 0 0 #ffffff');

      await parseBoxShadowFailure('');
      await parseBoxShadowFailure('0');
      await parseBoxShadowFailure('1 2 black');
      await parseBoxShadowFailure('1px black 2px');
      await parseBoxShadowFailure('1px 2px 2px 3px 4px');
      await parseBoxShadowFailure('1px 2px 2px inset 3px');
      await parseBoxShadowFailure('inset 1px 2px 2px inset');
      await parseBoxShadowFailure('1px 2px rgb(0, 0, 0) 2px');
      await parseBoxShadowFailure('hello 1px 2px');
      await parseBoxShadowFailure('1px 2px black 0 0 #ffffff');
      await parseBoxShadowFailure('1px2px');
      await parseBoxShadowFailure('1px 2pxrgb(0, 0, 0)');
    });

    it('renders the shadow swatch and color swatch', async () => {
      const stylePropertyTreeElement = getTreeElement('box-shadow', 'inset 10px 10px blue');
      await updateTitle(stylePropertyTreeElement);
      assert.exists(stylePropertyTreeElement.valueElement);

      const swatchEl = stylePropertyTreeElement.valueElement.firstElementChild?.firstElementChild?.firstElementChild;
      assert.isTrue(swatchEl?.classList.contains('css-shadow-swatch'));
      const colorSwatch = stylePropertyTreeElement.valueElement.querySelector('devtools-color-swatch');
      assert.exists(colorSwatch);
      assert.strictEqual(colorSwatch.color?.asString(), 'blue');
    });

    it('renders multiple icons for multiple shadows', async () => {
      const stylePropertyTreeElement = getTreeElement('box-shadow', 'inset 10px 11px blue, notashadow, 6px 5px red');
      await updateTitle(stylePropertyTreeElement);
      assert.exists(stylePropertyTreeElement.valueElement);

      const swatchElements = stylePropertyTreeElement.valueElement.querySelectorAll<HTMLElement>('.css-shadow-swatch');
      assert.exists(swatchElements);
      assert.lengthOf(swatchElements, 2);
      assert.strictEqual(swatchElements[0].parentElement?.innerText, 'inset 10px 11px blue');
      assert.strictEqual(swatchElements[1].parentElement?.innerText, '6px 5px red');
    });

    it('correctly parses text-shadow', async () => {
      const stylePropertyTreeElement =
          getTreeElement('text-shadow', 'inset 10px 11px blue, 6px 5px red, 5px 5px 0 0 yellow');
      await updateTitle(stylePropertyTreeElement);
      assert.exists(stylePropertyTreeElement.valueElement);
      const swatches = stylePropertyTreeElement.valueElement.querySelectorAll<HTMLElement>('.css-shadow-swatch');
      assert.exists(swatches);
      assert.lengthOf(swatches, 1);
      assert.strictEqual(swatches[0].parentElement?.innerText, '6px 5px red');
    });

    for (const colorMix of ['color-mix(in srgb, red, blue)', 'color-mix(in srgb, red, green, blue)']) {
      it(`renders a ${colorMix} child`, async () => {
        const stylePropertyTreeElement = getTreeElement('box-shadow', `10px 11px ${colorMix}`);
        await updateTitle(stylePropertyTreeElement);
        assert.exists(stylePropertyTreeElement.valueElement);
        const swatchEl = stylePropertyTreeElement.valueElement.firstElementChild?.firstElementChild?.firstElementChild;
        assert.isTrue(swatchEl?.classList.contains('css-shadow-swatch'));
        const swatches = stylePropertyTreeElement.valueElement.querySelectorAll('.color-mix-swatch');
        assert.lengthOf(swatches, 1);
      });
    }

    it('renders shadow icon in the presence of a var()', async () => {
      mockVariableMap['--offset'] = '10px 10px';
      mockVariableMap['--shadow'] = '10px 10px blue';

      const stylePropertyTreeElement = getTreeElement('box-shadow', 'var(--offset) red, var(--shadow)');
      await updateTitle(stylePropertyTreeElement);
      assert.exists(stylePropertyTreeElement.valueElement);
      const swatches = stylePropertyTreeElement.valueElement?.querySelectorAll<HTMLElement>('.css-shadow-swatch');
      assert.exists(swatches);
      assert.lengthOf(swatches, 2);
      assert.strictEqual(swatches[0].parentElement?.innerText, 'var(--offset) red');
      assert.strictEqual(swatches[1].parentElement?.innerText, 'var(--shadow)');
    });

    it('opens a shadow editor with the correct values', async () => {
      mockVariableMap['--offset'] = '10px 10px';

      const stylePropertyTreeElement =
          getTreeElement('box-shadow', 'var(--offset) red, inset 8px 9px 10px 11px yellow');
      await updateTitle(stylePropertyTreeElement);
      assert.exists(stylePropertyTreeElement.valueElement);
      const swatchElements = stylePropertyTreeElement.valueElement.querySelectorAll<HTMLElement>('.css-shadow-swatch');
      assert.exists(swatchElements);
      assert.lengthOf(swatchElements, 2);

      const showPopoverStub = sinon.stub(stylePropertyTreeElement.stylesContainer().swatchPopoverHelper(), 'show');

      const editorProperties = (editor: InlineEditor.CSSShadowEditor.CSSShadowEditor): string[] =>
          Array.from(editor.contentElement.querySelectorAll('.shadow-editor-field'))
              .map(field => field.querySelector('input')?.value ??
                       Array.from(field.querySelectorAll('button'))
                           .map(button => button.classList.contains('enabled') ? button.innerText : undefined)
                           .filter((b): b is string => Boolean(b)))
              .flat();

      {
        swatchElements[0].click();
        sinon.assert.calledOnce(showPopoverStub);
        assert.instanceOf(showPopoverStub.args[0][0], InlineEditor.CSSShadowEditor.CSSShadowEditor);
        const editor = showPopoverStub.args[0][0];
        const text = editorProperties(editor);
        assert.deepEqual(text, ['Outset', '10px', '10px', '0', '0']);
      }

      {
        swatchElements[1].click();
        sinon.assert.calledTwice(showPopoverStub);
        assert.instanceOf(showPopoverStub.args[1][0], InlineEditor.CSSShadowEditor.CSSShadowEditor);
        const editor = showPopoverStub.args[1][0];
        const text = editorProperties(editor);
        assert.deepEqual(text, ['Inset', '8px', '9px', '10px', '11px']);
      }
    });

    it('updates the style for shadow editor changes', async () => {
      const stylePropertyTreeElement = getTreeElement('box-shadow', '10px 11px red');
      renderElementIntoDOM(stylePropertyTreeElement.listItemElement, {allowMultipleChildren: true});
      await updateTitle(stylePropertyTreeElement);
      assert.exists(stylePropertyTreeElement.valueElement);
      const swatches = stylePropertyTreeElement.valueElement?.querySelectorAll<HTMLElement>('.css-shadow-swatch');
      assert.exists(swatches);
      assert.lengthOf(swatches, 1);
      const showPopoverStub = sinon.stub(stylePropertyTreeElement.stylesContainer().swatchPopoverHelper(), 'show');
      swatches[0].click();
      sinon.assert.calledOnce(showPopoverStub);

      const applyStyleTextStub = sinon.stub(stylePropertyTreeElement, 'applyStyleText');
      const button =
          showPopoverStub.args[0][0].contentElement.querySelector('.shadow-editor-button-right') as HTMLElement | null;
      button?.click();

      sinon.assert.calledOnceWithExactly(applyStyleTextStub, 'box-shadow: inset 10px 11px red', false);
    });

    it('updates the style for shadow editor changes and respects ordering', async () => {
      mockVariableMap['--y-color'] = '11px red';
      const stylePropertyTreeElement = getTreeElement('box-shadow', '10px var(--y-color)');
      renderElementIntoDOM(stylePropertyTreeElement.listItemElement, {allowMultipleChildren: true});
      await updateTitle(stylePropertyTreeElement);
      assert.exists(stylePropertyTreeElement.valueElement);
      const swatches = stylePropertyTreeElement.valueElement?.querySelectorAll<HTMLElement>('.css-shadow-swatch');
      assert.exists(swatches);
      assert.lengthOf(swatches, 1);
      const showPopoverStub = sinon.stub(stylePropertyTreeElement.stylesContainer().swatchPopoverHelper(), 'show');
      swatches[0].click();
      sinon.assert.calledOnce(showPopoverStub);

      const applyStyleTextStub = sinon.stub(stylePropertyTreeElement, 'applyStyleText');
      const inputs = Array.from(showPopoverStub.args[0][0].contentElement.querySelectorAll('.shadow-editor-field'))
                         .map(field => field.querySelector('input'));
      assert.exists(inputs[3]);
      inputs[3].value = '13px';
      inputs[3].dispatchEvent(new InputEvent('input', {data: '13px'}));

      sinon.assert.calledOnceWithExactly(applyStyleTextStub, 'box-shadow: 10px 11px 13px red', false);
    });

    it('correctly builds and updates the shadow model', async () => {
      mockVariableMap['--props'] = '12px 13px red';
      const stylePropertyTreeElement = getTreeElement('box-shadow', '10px 11px red, var(--props)');
      await updateTitle(stylePropertyTreeElement);
      assert.exists(stylePropertyTreeElement.valueElement);
      const swatchElements = stylePropertyTreeElement.valueElement.querySelectorAll<HTMLElement>('.css-shadow-swatch');
      assert.exists(swatchElements);
      assert.lengthOf(swatchElements, 2);

      const showPopoverStub = sinon.stub(stylePropertyTreeElement.stylesContainer().swatchPopoverHelper(), 'show');
      const applyStyleTextStub = sinon.stub(stylePropertyTreeElement, 'applyStyleText');

      swatchElements[0].click();
      sinon.assert.calledOnce(showPopoverStub);
      const firstInputs = Array.from(showPopoverStub.args[0][0].contentElement.querySelectorAll('.shadow-editor-field'))
                              .map(field => field.querySelector('input'));
      assert.strictEqual(firstInputs[1]?.value, '10px');
      assert.strictEqual(firstInputs[2]?.value, '11px');
      assert.strictEqual(firstInputs[3]?.value, '0');
      assert.strictEqual(firstInputs[4]?.value, '0');
      firstInputs[3]!.value = '5px';
      firstInputs[3]!.dispatchEvent(new InputEvent('input', {data: '5px'}));
      firstInputs[4]!.value = '8px';
      firstInputs[4]!.dispatchEvent(new InputEvent('input', {data: '8px'}));
      sinon.assert.calledWithExactly(applyStyleTextStub, 'box-shadow: 10px 11px 5px 8px red, var(--props)', false);

      swatchElements[1].click();
      sinon.assert.calledTwice(showPopoverStub);
      const secondInputs =
          Array.from(showPopoverStub.args[1][0].contentElement.querySelectorAll('.shadow-editor-field'))
              .map(field => field.querySelector('input'));
      assert.strictEqual(secondInputs[1]?.value, '12px');
      assert.strictEqual(secondInputs[2]?.value, '13px');
      assert.strictEqual(secondInputs[3]?.value, '0');
      assert.strictEqual(secondInputs[4]?.value, '0');
      secondInputs[3]!.value = '5px';
      secondInputs[3]!.dispatchEvent(new InputEvent('input', {data: '5px'}));
      secondInputs[4]!.value = '8px';
      secondInputs[4]!.dispatchEvent(new InputEvent('input', {data: '8px'}));
      sinon.assert.calledWithExactly(applyStyleTextStub, 'box-shadow: 10px 11px 5px 8px red, 12px 13px 5px 8px red',
                                     false);
    });

    class StubSyntaxNode implements CodeMirror.SyntaxNode {
      parent: CodeMirror.SyntaxNode|null = null;
      firstChild: CodeMirror.SyntaxNode|null = null;
      lastChild: CodeMirror.SyntaxNode|null = null;
      childAfter(): CodeMirror.SyntaxNode|null {
        return null;
      }
      childBefore(): CodeMirror.SyntaxNode|null {
        return null;
      }
      enter(): CodeMirror.SyntaxNode|null {
        return null;
      }
      nextSibling: CodeMirror.SyntaxNode|null = null;
      prevSibling: CodeMirror.SyntaxNode|null = null;
      cursor(): CodeMirror.TreeCursor {
        throw new Error('Method not implemented.');
      }
      resolve(): CodeMirror.SyntaxNode {
        return this;
      }
      resolveInner(): CodeMirror.SyntaxNode {
        return this;
      }
      enterUnfinishedNodesBefore(): CodeMirror.SyntaxNode {
        return this;
      }
      toTree(): CodeMirror.Tree {
        throw new Error('Method not implemented.');
      }
      getChild(): CodeMirror.SyntaxNode|null {
        throw new Error('Method not implemented.');
      }
      getChildren(): CodeMirror.SyntaxNode[] {
        throw new Error('Method not implemented.');
      }
      from = 0;
      to = 0;
      type = new CodeMirror.NodeType();
      name = '';
      tree: CodeMirror.Tree|null = null;
      node: CodeMirror.SyntaxNode = this;
      matchContext(): boolean {
        return false;
      }
    }

    it('shadow model renders text properties, authored properties, and computed text properties correctly', () => {
      const renderingContext = sinon.createStubInstance(Elements.PropertyRenderer.RenderingContext);
      const expansionContext = sinon.createStubInstance(Elements.PropertyRenderer.RenderingContext);
      const y = new StubSyntaxNode();
      const spread = new StubSyntaxNode();
      const blur = new StubSyntaxNode();
      const variable = new StubSyntaxNode();
      const properties = [
        {
          value: '10px',
          source: null,
          expansionContext: null,
          propertyType: Elements.StylePropertyTreeElement.ShadowPropertyType.X,
        },
        {
          value: y,
          source: null,
          expansionContext: null,
          propertyType: Elements.StylePropertyTreeElement.ShadowPropertyType.Y,
        },
        {
          value: blur,
          source: variable,
          expansionContext,
          propertyType: Elements.StylePropertyTreeElement.ShadowPropertyType.BLUR,
        },
        {
          value: spread,
          source: variable,
          expansionContext,
          propertyType: Elements.StylePropertyTreeElement.ShadowPropertyType.SPREAD,
        },
      ];

      sinon.stub(Elements.PropertyRenderer.Renderer, 'render').callsFake((nodeOrNodes, context) => {
        if (!Array.isArray(nodeOrNodes)) {
          nodeOrNodes = [nodeOrNodes];
        }
        const nodes = nodeOrNodes
                          .map(node => {
                            switch (node) {
                              case y:
                                return context === renderingContext && document.createTextNode('y');
                              case blur:
                                return context === expansionContext && document.createTextNode('blur');
                              case spread:
                                return context === expansionContext && document.createTextNode('spread');
                              case variable:
                                return context === renderingContext && document.createTextNode('var()');
                              default:
                                return undefined;
                            }
                          })
                          .filter(b => !!b);
        return html`${nodes}`;
      });
      const model = new Elements.StylePropertyTreeElement.ShadowModel(
          SDK.CSSPropertyParserMatchers.ShadowType.BOX_SHADOW, properties, renderingContext);

      const container = document.createElement('div');
      render(model.renderContents(), container);
      assert.strictEqual(container.innerText, '10px y var()');

      model.setBlurRadius(new InlineEditor.CSSShadowEditor.CSSLength(12, 'px'));
      render(model.renderContents(), container);
      assert.strictEqual(container.innerText, '10px y 12px spread');
      assert.deepEqual(properties.map(p => p.source), [null, null, null, null]);
    });
  });

  describe('AnchorFunctionRenderer', () => {
    let revealStub: sinon.SinonStub;
    let hideDOMNodeHighlightStub: sinon.SinonStub;
    let highlightMock: sinon.SinonExpectation;
    let fakeParentNode: SDK.DOMModel.DOMNode;
    let fakeDOMNode: SDK.DOMModel.DOMNode;

    beforeEach(() => {
      fakeParentNode = {
        localName() {
          return 'span';
        },
        isSVGNode() {
          return false;
        },
        getAnchorBySpecifier() {
          return Promise.resolve(fakeDOMNode);
        },
      } as SDK.DOMModel.DOMNode;

      fakeDOMNode = {
        localName() {
          return 'span';
        },
        isSVGNode() {
          return false;
        },
        highlight() {
          highlightMock();
        },
      } as SDK.DOMModel.DOMNode;
      highlightMock = sinon.mock();
      revealStub = sinon.stub(Common.Revealer.RevealerRegistry.prototype, 'reveal');
      hideDOMNodeHighlightStub = sinon.stub(SDK.OverlayModel.OverlayModel, 'hideDOMNodeHighlight');
      connection.setHandler('DOM.getAnchorElement', null);
      connection.setSuccessHandler('DOM.getAnchorElement',
                                   () => ({result: undefined} as unknown as Protocol.DOM.GetAnchorElementResponse));
    });

    it('renders anchor() function correctly', async () => {
      const stylePropertyTreeElement = getTreeElement('left', 'anchor(top)');

      await updateTitle(stylePropertyTreeElement);

      assert.strictEqual(stylePropertyTreeElement.valueElement!.innerText, 'anchor(top)');
    });

    it('renders `AnchorFunctionLinkSwatch` after decorating the element', async () => {
      const waitForDecorationPromise =
          spyCall(Elements.StylePropertyTreeElement.AnchorFunctionRenderer, 'decorateAnchorForAnchorLink');
      const stylePropertyTreeElement = getTreeElement('left', 'anchor(--identifier top)');
      sinon.stub(stylePropertyTreeElement, 'node').returns(fakeParentNode);

      await updateTitle(stylePropertyTreeElement);
      await (await waitForDecorationPromise).result;
      assert.exists(stylePropertyTreeElement.valueElement);
      const anchorFunctionLinkSwatch = stylePropertyTreeElement.valueElement.querySelector<HTMLElement>('.link-swatch');
      assert.exists(anchorFunctionLinkSwatch);

      assert.strictEqual(anchorFunctionLinkSwatch.querySelector('button')?.textContent, '--identifier');
    });

    it('should highlight node when `onMouseEnter` triggered from `AnchorFunctionLinkSwatch`', async () => {
      const waitForDecorationPromise =
          spyCall(Elements.StylePropertyTreeElement.AnchorFunctionRenderer, 'decorateAnchorForAnchorLink');
      const stylePropertyTreeElement = getTreeElement('left', 'anchor(--identifier top)');
      sinon.stub(stylesSidebarPane, 'node').returns(fakeParentNode);

      await updateTitle(stylePropertyTreeElement);
      await (await waitForDecorationPromise).result;
      assert.exists(stylePropertyTreeElement.valueElement);
      const anchorFunctionLinkSwatch = stylePropertyTreeElement.valueElement.querySelector<HTMLElement>('.link-swatch');
      assert.exists(anchorFunctionLinkSwatch);
      anchorFunctionLinkSwatch.dispatchEvent(new Event('mouseenter'));

      sinon.assert.calledOnce(highlightMock);
    });

    it('should clear DOM highlight when `onMouseLeave` triggered from `AnchorFunctionLinkSwatch`', async () => {
      const waitForDecorationPromise =
          spyCall(Elements.StylePropertyTreeElement.AnchorFunctionRenderer, 'decorateAnchorForAnchorLink');
      const stylePropertyTreeElement = getTreeElement('left', 'anchor(--identifier top)');
      sinon.stub(stylesSidebarPane, 'node').returns(fakeParentNode);

      await updateTitle(stylePropertyTreeElement);
      await (await waitForDecorationPromise).result;
      assert.exists(stylePropertyTreeElement.valueElement);
      const anchorFunctionLinkSwatch = stylePropertyTreeElement.valueElement.querySelector<HTMLElement>('.link-swatch');
      assert.exists(anchorFunctionLinkSwatch);
      anchorFunctionLinkSwatch.dispatchEvent(new Event('mouseleave'));

      sinon.assert.calledOnce(hideDOMNodeHighlightStub);
    });

    it('should reveal anchor node when `onLinkActivate` triggered from `AnchorFunctionLinkSwatch`', async () => {
      const waitForDecorationPromise =
          spyCall(Elements.StylePropertyTreeElement.AnchorFunctionRenderer, 'decorateAnchorForAnchorLink');
      const stylePropertyTreeElement = getTreeElement('left', 'anchor(--identifier top)');
      sinon.stub(stylesSidebarPane, 'node').returns(fakeParentNode);

      await updateTitle(stylePropertyTreeElement);
      await (await waitForDecorationPromise).result;
      assert.exists(stylePropertyTreeElement.valueElement);
      const anchorFunctionLinkSwatch = stylePropertyTreeElement.valueElement.querySelector<HTMLElement>('.link-swatch');
      assert.exists(anchorFunctionLinkSwatch);
      anchorFunctionLinkSwatch.querySelector('button')?.click();

      sinon.assert.calledOnce(revealStub);
      sinon.assert.calledWith(revealStub, fakeDOMNode);
    });

    async function createAnchorFunctionLinkSwatch(
        data: {identifier: string|undefined, anchorNode: SinonStubbedInstance<SDK.DOMModel.DOMNode>|undefined}):
        Promise<HTMLDivElement> {
      sinon.stub(stylesSidebarPane.node()!, 'getAnchorBySpecifier').resolves(data.anchorNode);
      const content = document.createElement('div');
      render(await Elements.StylePropertyTreeElement.AnchorFunctionRenderer.decorateAnchorForAnchorLink(
                 stylesSidebarPane, data),
             content);
      return content;
    }

    describe('when identifier exists', () => {
      it('should render a defined link when `anchorNode` is resolved correctly', async () => {
        const data = {
          identifier: '--identifier',
          anchorNode: sinon.createStubInstance(SDK.DOMModel.DOMNode),
        };
        const content = await createAnchorFunctionLinkSwatch(data);
        const swatchElement = content.querySelector<HTMLElement>('.link-swatch');
        assert.exists(swatchElement);
        const button = swatchElement.querySelector('button');
        assert.exists(button);
        assert.strictEqual(button.textContent.trim(), data.identifier);
        assert.isFalse(button.classList.contains('undefined'));
        assert.isNull(button.getAttribute('title'));
        assert.include(button.getAttribute('jslog') ?? '', 'anchor-link');
      });

      it('should render an undefined link when `anchorNode` is not resolved correctly', async () => {
        const data = {
          identifier: '--identifier',
          anchorNode: undefined,
        };
        const content = await createAnchorFunctionLinkSwatch(data);
        const swatchElement = content.querySelector<HTMLElement>('.link-swatch');
        assert.exists(swatchElement);
        const button = swatchElement.querySelector('button');
        assert.exists(button);
        assert.strictEqual(button.textContent.trim(), data.identifier);
        assert.isTrue(button.classList.contains('undefined'));
        assert.strictEqual(button.getAttribute('title'), '--identifier isn’t defined');
        assert.include(button.getAttribute('jslog') ?? '', 'anchor-link');
      });

      it('should call `onMouseEnter` when mouse enters linkSwatch', async () => {
        const data = {
          identifier: '--identifier',
          anchorNode: sinon.createStubInstance(SDK.DOMModel.DOMNode),
        };

        const linkSwatch = await createAnchorFunctionLinkSwatch(data);
        linkSwatch.querySelector<HTMLElement>('.link-swatch')?.dispatchEvent(new Event('mouseenter'));

        sinon.assert.calledOnce(data.anchorNode.highlight);
      });

      it('should call `onMouseLeave` when mouse leaves linkSwatch', async () => {
        const data = {
          identifier: '--identifier',
          anchorNode: sinon.createStubInstance(SDK.DOMModel.DOMNode),
        };
        const linkSwatch = await createAnchorFunctionLinkSwatch(data);
        linkSwatch.querySelector<HTMLElement>('.link-swatch')?.dispatchEvent(new Event('mouseleave'));

        sinon.assert.calledOnce(hideDOMNodeHighlightStub);
      });
    });

    describe('when identifier does not exist', () => {
      it('should not render anything when `anchorNode` is not resolved correctly', async () => {
        const data = {
          identifier: undefined,
          anchorNode: undefined,
        };
        const component = await createAnchorFunctionLinkSwatch(data);

        assert.isEmpty(component.children);
        assert.isEmpty(component.textContent);
      });

      it('should render icon link when `anchorNode` is resolved correctly', async () => {
        const data = {
          identifier: undefined,
          anchorNode: sinon.createStubInstance(SDK.DOMModel.DOMNode),
        };
        const component = await createAnchorFunctionLinkSwatch(data);

        const icon = component?.querySelector('devtools-icon');

        assert.exists(icon);
      });

      it('should call `onMouseEnter` when mouse enters the icon', async () => {
        const data = {
          identifier: undefined,
          anchorNode: sinon.createStubInstance(SDK.DOMModel.DOMNode),
        };
        const component = await createAnchorFunctionLinkSwatch(data);

        const icon = component?.querySelector('devtools-icon')!;
        icon?.dispatchEvent(new Event('mouseenter'));

        sinon.assert.calledOnce(data.anchorNode.highlight);
      });

      it('should call `onMouseLeave` when mouse leaves the icon', async () => {
        const data = {
          identifier: undefined,
          anchorNode: sinon.createStubInstance(SDK.DOMModel.DOMNode),
        };
        const component = await createAnchorFunctionLinkSwatch(data);

        const icon = component?.querySelector('devtools-icon')!;
        icon?.dispatchEvent(new Event('mouseleave'));

        sinon.assert.calledOnce(hideDOMNodeHighlightStub);
      });

      it('should call `onLinkActivate` when clicking on the icon', async () => {
        const data = {
          identifier: undefined,
          anchorNode: sinon.createStubInstance(SDK.DOMModel.DOMNode),
        };
        const component = await createAnchorFunctionLinkSwatch(data);

        const icon = component?.querySelector('devtools-icon')!;
        icon?.dispatchEvent(new Event('click'));

        sinon.assert.calledOnce(revealStub);
        assert.strictEqual(revealStub.args[0][0], data.anchorNode);
      });
    });
  });

  describe('AnchorFunctionRenderer', () => {
    let highlightMock: sinon.SinonExpectation;
    let fakeDOMNode: SDK.DOMModel.DOMNode;

    beforeEach(() => {
      fakeDOMNode = {
        localName() {
          return 'span';
        },
        isSVGNode() {
          return false;
        },
        highlight() {
          highlightMock();
        },
      } as SDK.DOMModel.DOMNode;
      highlightMock = sinon.mock();
      sinon.stub(SDK.DOMModel.DOMNode.prototype, 'getAnchorBySpecifier').resolves(fakeDOMNode);
    });

    it('renders `position-anchor` property correctly before anchor is decorated', async () => {
      const stylePropertyTreeElement = getTreeElement('position-anchor', '--anchor');

      await updateTitle(stylePropertyTreeElement);

      assert.strictEqual(stylePropertyTreeElement.valueElement!.innerText, '--anchor');
    });

    it('renders `position-anchor` property correctly after anchor is decorated', async () => {
      const waitForDecorationPromise =
          spyCall(Elements.StylePropertyTreeElement.AnchorFunctionRenderer, 'decorateAnchorForAnchorLink');
      const stylePropertyTreeElement = getTreeElement('position-anchor', '--anchor');

      await updateTitle(stylePropertyTreeElement);
      await (await waitForDecorationPromise).result;
      assert.exists(stylePropertyTreeElement.valueElement);

      const anchorFunctionLinkSwatch = stylePropertyTreeElement.valueElement.querySelector<HTMLElement>('.link-swatch');
      assert.exists(anchorFunctionLinkSwatch);
    });
  });

  describe('LightDarkColorRenderer', () => {
    function addColorSchemeProperty(value: string) {
      const property = addProperty('color-scheme', value);
      property.range = matchedStyles.nodeStyles()[0].range;
      matchedStyles.resetActiveProperties();
      return property;
    }

    it('renders light-dark correctly', async () => {
      const colorSchemeSpy =
          sinon.spy(Elements.StylePropertyTreeElement.LightDarkColorRenderer.prototype, 'applyColorScheme');
      const resolvePropertySpy = sinon.spy(SDK.CSSMatchedStyles.CSSMatchedStyles.prototype, 'resolveProperty');
      const colorSchemeProperty = addColorSchemeProperty('light dark');

      async function check(colorScheme: SDK.CSSModel.ColorScheme, lightText: string, darkText: string) {
        const variableName = (text: string) => text.substring('var('.length, text.length - 1);
        const lightDark = `light-dark(${lightText}, ${darkText})`;
        colorSchemeProperty.setLocalValue(colorScheme);
        resolvePropertySpy.resetHistory();
        const stylePropertyTreeElement = getTreeElement('color', lightDark);
        await updateTitle(stylePropertyTreeElement);
        await Promise.all(colorSchemeSpy.returnValues);

        sinon.assert.calledOnceWithExactly(
            resolvePropertySpy, 'color-scheme', stylePropertyTreeElement.property.ownerStyle);

        assert.exists(stylePropertyTreeElement.valueElement);
        const swatches = stylePropertyTreeElement.valueElement.querySelectorAll('devtools-color-swatch');
        assert.exists(swatches);
        assert.lengthOf(swatches, 3);
        const [swatch, light, dark] = swatches;
        assert.strictEqual((swatch?.nextElementSibling as HTMLElement | null)?.innerText, lightDark);
        const activeColor = colorScheme === SDK.CSSModel.ColorScheme.LIGHT ? lightText : darkText;
        assert.strictEqual(swatch.color?.getAuthoredText(), mockVariableMap[variableName(activeColor)] ?? activeColor);
        const active = colorScheme === SDK.CSSModel.ColorScheme.LIGHT ? light : dark;
        const inactive = colorScheme === SDK.CSSModel.ColorScheme.LIGHT ? dark : light;
        assert.isTrue(inactive.parentElement?.parentElement?.classList.contains('inactive-value'));
        assert.isFalse(active.parentElement?.parentElement?.classList.contains('inactive-value'));
        stylePropertyTreeElement.valueElement.remove();
      }

      await check(SDK.CSSModel.ColorScheme.LIGHT, 'red', 'blue');
      await check(SDK.CSSModel.ColorScheme.DARK, 'red', 'blue');
      await check(SDK.CSSModel.ColorScheme.LIGHT, 'red', 'var(--blue)');
      await check(SDK.CSSModel.ColorScheme.DARK, 'red', 'var(--blue)');
      await check(SDK.CSSModel.ColorScheme.LIGHT, 'var(--blue)', 'red');
      await check(SDK.CSSModel.ColorScheme.DARK, 'var(--blue)', 'red');
    });

    it('renders light-dark correctly if the color scheme cannot be resolved', async () => {
      const lightDark = 'light-dark(red, blue)';
      const cssModel = sinon.createStubInstance(SDK.CSSModel.CSSModel);
      sinon.stub(stylesSidebarPane, 'cssModel').returns(cssModel);
      cssModel.cachedMatchedCascadeForNode.resolves(null);
      cssModel.colorScheme.resolves(undefined);
      addColorSchemeProperty('light dark');
      const stylePropertyTreeElement = getTreeElement('color', lightDark);
      const colorSchemeSpy =
          sinon.spy(Elements.StylePropertyTreeElement.LightDarkColorRenderer.prototype, 'applyColorScheme');
      await updateTitle(stylePropertyTreeElement);
      await Promise.all(colorSchemeSpy.returnValues);

      const swatches = stylePropertyTreeElement.valueElement?.querySelectorAll('devtools-color-swatch');
      assert.exists(swatches);
      assert.lengthOf(swatches, 3);
      assert.isNull(swatches[0].color);
      assert.strictEqual(swatches[0].nextElementSibling?.textContent, 'light-dark(red, blue)');
      assert.strictEqual(swatches[1].nextElementSibling?.textContent, 'red');
      assert.strictEqual(swatches[2].nextElementSibling?.textContent, 'blue');
    });

    it('renders light-dark without color-scheme correctly', async () => {
      const lightDark = 'light-dark(red, blue)';
      const stylePropertyTreeElement = getTreeElement('color', lightDark);
      // leave color-scheme unset
      const colorSchemeSpy =
          sinon.spy(Elements.StylePropertyTreeElement.LightDarkColorRenderer.prototype, 'applyColorScheme');
      await updateTitle(stylePropertyTreeElement);
      await Promise.all(colorSchemeSpy.returnValues);

      const swatches = stylePropertyTreeElement.valueElement?.querySelectorAll('devtools-color-swatch');
      assert.exists(swatches);
      assert.lengthOf(swatches, 3);
      assert.strictEqual(swatches[0].getText(), 'red');
      assert.strictEqual(swatches[0].nextElementSibling?.textContent, 'light-dark(red, blue)');
      assert.strictEqual(swatches[1].nextElementSibling?.textContent, 'red');
      assert.strictEqual(swatches[2].nextElementSibling?.textContent, 'blue');
    });

    it('renders light-dark with undefined vars correctly', async () => {
      const lightDark = 'light-dark(red, var(--undefined))';
      addColorSchemeProperty('light dark');
      const stylePropertyTreeElement = getTreeElement('color', lightDark);
      const colorSchemeSpy =
          sinon.spy(Elements.StylePropertyTreeElement.LightDarkColorRenderer.prototype, 'applyColorScheme');
      await updateTitle(stylePropertyTreeElement);
      await Promise.all(colorSchemeSpy.returnValues);

      const swatches = stylePropertyTreeElement.valueElement?.querySelectorAll('devtools-color-swatch');
      assert.exists(swatches);
      assert.lengthOf(swatches, 1);
      assert.strictEqual(swatches[0].nextElementSibling?.textContent, 'red');
      assert.strictEqual(swatches[0].parentElement?.style.textDecoration, '');
    });

    it('connects inner and outer swatches', async () => {
      const colorSchemeSpy =
          sinon.spy(Elements.StylePropertyTreeElement.LightDarkColorRenderer.prototype, 'applyColorScheme');
      const colorSchemeProperty = addColorSchemeProperty('light dark');
      for (const colorScheme of [SDK.CSSModel.ColorScheme.LIGHT, SDK.CSSModel.ColorScheme.DARK]) {
        const lightDark = 'light-dark(red, blue)';
        colorSchemeProperty.setLocalValue(colorScheme);
        const stylePropertyTreeElement = getTreeElement('color', lightDark);
        await updateTitle(stylePropertyTreeElement);
        await Promise.all(colorSchemeSpy.returnValues);

        const swatches = stylePropertyTreeElement.valueElement?.querySelectorAll('devtools-color-swatch');
        assert.exists(swatches);
        assert.lengthOf(swatches, 3);
        const [outerSwatch, lightSwatch, darkSwatch] = swatches;
        const newLightColor = Common.Color.parse('white') as Common.Color.Color;
        const newDarkColor = Common.Color.parse('black') as Common.Color.Color;
        lightSwatch.setColor(newLightColor);
        darkSwatch.setColor(newDarkColor);

        if (colorScheme === SDK.CSSModel.ColorScheme.DARK) {
          assert.strictEqual(outerSwatch.color, newDarkColor);
        } else {
          assert.strictEqual(outerSwatch.color, newLightColor);
        }
      }
    });

    it('renders light-dark with !important color-scheme overriding inline style', async () => {
      const colorSchemeSpy =
          sinon.spy(Elements.StylePropertyTreeElement.LightDarkColorRenderer.prototype, 'applyColorScheme');
      const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      node.id = 1 as Protocol.DOM.NodeId;
      node.nodeType.returns(Node.ELEMENT_NODE);
      const customMatchedStyles = await getMatchedStyles({
        connection,
        cssModel,
        node,
        inlinePayload: ruleMatch('', [{name: 'color-scheme', value: 'light'}]).rule.style,
        matchedPayload: [
          ruleMatch('.dark',
                    [
                      {name: 'color-scheme', value: 'dark', important: true},
                      {name: 'color', value: 'light-dark(green, blue)'},
                    ]),
        ],
      });

      assert.lengthOf(customMatchedStyles.nodeStyles(), 2);
      const darkRuleStyle = customMatchedStyles.nodeStyles()[1];
      const colorProperty = darkRuleStyle.allProperties().find(p => p.name === 'color');
      assert.exists(colorProperty);
      const section = new Elements.StylePropertiesSection.StylePropertiesSection(stylesSidebarPane, customMatchedStyles,
                                                                                 darkRuleStyle, 0, null, null, null);
      const stylePropertyTreeElement = new Elements.StylePropertyTreeElement.StylePropertyTreeElement({
        stylesContainer: stylesSidebarPane,
        section,
        matchedStyles: customMatchedStyles,
        property: colorProperty,
        isShorthand: false,
        inherited: false,
        overloaded: false,
        newProperty: false,
      });

      await updateTitle(stylePropertyTreeElement);
      await Promise.all(colorSchemeSpy.returnValues);

      const swatches = stylePropertyTreeElement.valueElement?.querySelectorAll('devtools-color-swatch');
      assert.exists(swatches);
      assert.lengthOf(swatches, 3);
      const [swatch, light, dark] = swatches;
      assert.strictEqual(swatch.color?.getAuthoredText(), 'blue');
      assert.exists(light.closest('.inactive-value'));
      assert.notExists(dark.closest('.inactive-value'));
    });
  });

  describe('ContrastColorRenderer', () => {
    it('renders contrast-color() with two color swatches', async () => {
      const blackContrast = 'contrast-color(black)';
      const stylePropertyTreeElement = getTreeElement('color', blackContrast);
      await updateTitle(stylePropertyTreeElement);

      const swatches = stylePropertyTreeElement.valueElement?.querySelectorAll('devtools-color-swatch');
      assert.exists(swatches);
      assert.lengthOf(swatches, 2);
      assert.strictEqual(swatches[0].getText(), 'rgb(255, 255, 255)');
      assert.strictEqual(swatches[0].nextElementSibling?.textContent, 'contrast-color(black)');
      assert.strictEqual(swatches[1].nextElementSibling?.textContent, 'black');
    });
  });

  describe('AngleRenderer', () => {
    async function renderAngle(name: string, value: string) {
      const stylePropertyTreeElement = getTreeElement(name, value);
      const valueElement = await updateTitle(stylePropertyTreeElement);
      const angleEl = valueElement.querySelector<HTMLElement>('.css-angle-widget');
      assert.exists(angleEl);
      const angle = LegacyUI.Widget.Widget.get(angleEl);
      assert.instanceOf(angle, Elements.CSSAngle.CSSAngle);
      return {angle, valueElement};
    }

    it('shows the color of an hsl() in the editor of its hue', async () => {
      const {angle} = await renderAngle('color', 'hsl(120deg, 100%, 50%)');
      assert.strictEqual(angle.propertyValue, 'hsl(120deg, 100%, 50%)');
    });

    it('shows the color of an hsl() with the edited hue in the editor', async () => {
      const {angle} = await renderAngle('color', 'hsl(120deg, 100%, 50%)');
      angle.updateAngle({value: 240, unit: Elements.CSSAngleUtils.AngleUnit.DEG});
      assert.strictEqual(angle.propertyValue, 'hsl(240deg, 100%, 50%)');
    });

    it('shows the color of an hsl() with a hue that was edited to 0 in the editor', async () => {
      const {angle} = await renderAngle('color', 'hsl(120deg, 100%, 50%)');
      angle.updateAngle({value: 0, unit: Elements.CSSAngleUtils.AngleUnit.DEG});
      assert.strictEqual(angle.propertyValue, 'hsl(0deg, 100%, 50%)');
    });

    it('updates the hsl() color swatch when the hue angle is edited', async () => {
      const {angle, valueElement} = await renderAngle('color', 'hsl(120deg, 100%, 50%)');
      const colorSwatch = valueElement.querySelector('devtools-color-swatch');
      assert.exists(colorSwatch);

      angle.updateAngle({value: 240, unit: Elements.CSSAngleUtils.AngleUnit.DEG});
      assert.strictEqual(colorSwatch.color?.asString(Common.Color.Format.HSL), 'hsl(240deg 100% 50%)');

      angle.updateAngle({value: 0, unit: Elements.CSSAngleUtils.AngleUnit.DEG});
      assert.strictEqual(colorSwatch.color?.asString(Common.Color.Format.HSL), 'hsl(0deg 100% 50%)');
    });

    it('shows the gradient in the editor of its angle', async () => {
      const {angle} = await renderAngle('background', 'linear-gradient(45deg, red, var(--blue))');
      assert.strictEqual(angle.propertyValue, 'linear-gradient(45deg, red, blue)');
    });

    it('shows the gradient with the edited angle in the editor', async () => {
      const {angle} = await renderAngle('background', 'linear-gradient(45deg, red, var(--blue))');
      angle.updateAngle({value: 50, unit: Elements.CSSAngleUtils.AngleUnit.DEG});
      assert.strictEqual(angle.propertyValue, 'linear-gradient(50deg, red, blue)');
    });
  });

  describe('CSSWideKeywordRenderer', () => {
    function mockResolvedKeyword(propertyName: string, _keyword: SDK.CSSMetadata.CSSWideKeyword,
                                 propertyValue = ''): SDK.CSSProperty.CSSProperty {
      const originalDeclaration =
          new SDK.CSSProperty.CSSProperty(sinon.createStubInstance(SDK.CSSStyleDeclaration.CSSStyleDeclaration), 0,
                                          propertyName, propertyValue, false, false, true, false);
      sinon.stub(matchedStyles, 'resolveGlobalKeyword')
          .callsFake(
              (property, keyword) => property.name === propertyName && property.value === keyword ?
                  new SDK.CSSMatchedStyles.CSSValueSource(originalDeclaration) :
                  null);
      return originalDeclaration;
    }

    it('linkifies keywords to the referenced declarations', async () => {
      const keyword = SDK.CSSMetadata.CSSWideKeywords[0];
      const originalDeclaration = mockResolvedKeyword('width', keyword);
      const stylePropertyTreeElement = getTreeElement(originalDeclaration.name, keyword);
      await updateTitle(stylePropertyTreeElement);
      assert.exists(stylePropertyTreeElement.valueElement);

      const linkSwatch = stylePropertyTreeElement.valueElement.querySelector<HTMLElement>('.link-swatch');
      assert.isOk(linkSwatch);
      assert.strictEqual(linkSwatch.innerText, keyword);
      const spy = sinon.spy(stylePropertyTreeElement.stylesContainer(), 'revealProperty');
      linkSwatch.querySelector('button')?.click();
      sinon.assert.calledOnceWithExactly(spy, originalDeclaration);
    });

    it('shows non-existant referenced declarations as unlinked', async () => {
      const stylePropertyTreeElement = getTreeElement('width', SDK.CSSMetadata.CSSWideKeywords[0]);
      await updateTitle(stylePropertyTreeElement);
      const linkSwatch = stylePropertyTreeElement.valueElement?.querySelector<HTMLElement>('.link-swatch');
      assert.isNotOk(linkSwatch);
    });

    it('renders colors', async () => {
      const keyword = SDK.CSSMetadata.CSSWideKeywords[0];
      const originalDeclaration = mockResolvedKeyword('color', keyword, 'red');
      const stylePropertyTreeElement = getTreeElement(originalDeclaration.name, keyword);
      await updateTitle(stylePropertyTreeElement);
      const colorSwatch = stylePropertyTreeElement.valueElement?.querySelector('devtools-color-swatch');
      assert.isOk(colorSwatch);
      assert.strictEqual(colorSwatch.color?.asString(), 'red');
    });

    it('renders a color swatch for inherited dynamic colors', async () => {
      const relativeColor = 'oklch(from oklch(0.6 0.2 250) calc(l - 0.25) c h)';
      connection.setHandler('CSS.resolveValues', null);
      connection.setSuccessHandler(
          'CSS.resolveValues',
          (request: Protocol.CSS.ResolveValuesRequest) =>
              ({results: request.values.map(v => v === relativeColor ? 'oklch(0.35 0.2 250)' : v)}));
      const stylesCssModel = stylesSidebarPane.cssModel();
      assert.exists(stylesCssModel);
      const resolveValuesSpy = sinon.spy(stylesCssModel, 'resolveValues');

      const keyword = SDK.CSSMetadata.CSSWideKeywords[0];
      const originalDeclaration = mockResolvedKeyword('color', keyword, relativeColor);
      const stylePropertyTreeElement = getTreeElement(originalDeclaration.name, keyword);
      await updateTitle(stylePropertyTreeElement);
      await Promise.all(resolveValuesSpy.returnValues);
      await LegacyUI.Widget.Widget.allUpdatesComplete;

      assert.strictEqual(
          stylePropertyTreeElement.valueElement?.querySelector('devtools-color-swatch')?.color?.asString(),
          'oklch(0.35 0.2 250)');
    });

    it('does not render inside function rules', async () => {
      const stylePropertyTreeElement = await getTreeElementForFunctionRule('--func', 'initial');
      await updateTitle(stylePropertyTreeElement);
      assert.notExists(stylePropertyTreeElement.valueElement?.querySelector<HTMLElement>('.link-swatch'));
    });
  });

  describe('!important', () => {
    const cases: Array<{
      description: string,
      value: string,
      attributes?: Record<string, string>,
      inherited?: Protocol.CSS.CSSProperty[],
    }> =
        [
          {description: 'a color', value: 'red'},
          {description: 'attr()', value: 'attr(data-color type(<color>))', attributes: {'data-color': 'red'}},
          {
            description: 'a CSS-wide keyword',
            value: 'inherit',
            inherited: [{name: '--red', value: 'red !important', important: true}],
          },
        ];

    for (const {description, value, attributes, inherited} of cases) {
      it(`renders the color of an important variable set to ${description}`, async () => {
        const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
        node.id = 1 as Protocol.DOM.NodeId;
        node.nodeType.returns(1);
        node.getAttribute.callsFake(name => attributes?.[name]);
        const parent = sinon.createStubInstance(SDK.DOMModel.DOMNode);
        parent.id = 2 as Protocol.DOM.NodeId;
        parent.nodeType.returns(1);
        node.parentNode = parent;
        const matchedStyles = await getMatchedStyles({
          connection,
          node,
          matchedPayload: [ruleMatch(
              'div',
              [
                {name: '--red', value: `${value} !important`, important: true},
                {name: 'color', value: 'var(--red)'},
              ],
              )],
          inheritedPayload: [{matchedCSSRules: [ruleMatch('div', inherited ?? [])]}],
        });
        for (const property of matchedStyles.nodeStyles()[0].allProperties()) {
          const stylePropertyTreeElement = new Elements.StylePropertyTreeElement.StylePropertyTreeElement({
            stylesContainer: stylesSidebarPane,
            section: new Elements.StylePropertiesSection.StylePropertiesSection(
                new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel), matchedStyles,
                property.ownerStyle, 0, null, null, null),
            matchedStyles,
            property,
            isShorthand: false,
            inherited: false,
            overloaded: false,
            newProperty: false,
          });

          await updateTitle(stylePropertyTreeElement);

          const colorSwatch = stylePropertyTreeElement.valueElement?.querySelector('devtools-color-swatch');
          assert.exists(colorSwatch);
          assert.strictEqual(colorSwatch.color?.asString(), 'red');
        }
      });
    }
  });

  describe('PositionAreaRenderer', () => {
    it('renders a trigger button for position-area property', async () => {
      const stylePropertyTreeElement = getTreeElement('position-area', 'bottom right');
      await updateTitle(stylePropertyTreeElement);
      assert.exists(stylePropertyTreeElement.valueElement);
      const icon = stylePropertyTreeElement.valueElement.querySelector('devtools-icon.position-area-swatch-icon');
      assert.exists(icon);
    });

    it('does not render trigger button for invalid position-area values', async () => {
      const stylePropertyTreeElement = getTreeElement('position-area', 'foo bar');
      await updateTitle(stylePropertyTreeElement);
      assert.exists(stylePropertyTreeElement.valueElement);
      const icon = stylePropertyTreeElement.valueElement.querySelector('devtools-icon.position-area-swatch-icon');
      assert.isNull(icon);
    });

    it('opens PositionAreaEditor popover when button is clicked', async () => {
      const stylePropertyTreeElement = getTreeElement('position-area', 'bottom right');
      await updateTitle(stylePropertyTreeElement);
      assert.exists(stylePropertyTreeElement.valueElement);
      const icon = stylePropertyTreeElement.valueElement.querySelector('devtools-icon.position-area-swatch-icon');
      assert.exists(icon);
      const popoverHelper = stylePropertyTreeElement.stylesContainer().swatchPopoverHelper();
      const showSpy = sinon.spy(popoverHelper, 'show');
      icon.dispatchEvent(new MouseEvent('click', {bubbles: true}));
      sinon.assert.calledOnce(showSpy);
      const editor = showSpy.firstCall.args[0];
      assert.instanceOf(editor, InlineEditor.PositionAreaEditor.PositionAreaEditor);
      assert.isTrue(popoverHelper.isShowing());
      assert.isAbove(editor.contentElement.childElementCount, 0);

      icon.dispatchEvent(new MouseEvent('click', {bubbles: true}));
      assert.isFalse(popoverHelper.isShowing());
    });

    it('consumes mousedown event on the trigger button', async () => {
      const stylePropertyTreeElement = getTreeElement('position-area', 'bottom right');
      await updateTitle(stylePropertyTreeElement);
      assert.exists(stylePropertyTreeElement.valueElement);
      const icon = stylePropertyTreeElement.valueElement.querySelector('devtools-icon.position-area-swatch-icon');
      assert.exists(icon);
      const mousedownEvent = new MouseEvent('mousedown', {bubbles: true, cancelable: true});
      const consumeSpy = sinon.spy(mousedownEvent, 'consume');
      icon.dispatchEvent(mousedownEvent);
      sinon.assert.calledOnce(consumeSpy);
    });

    it('updates style when position area changes', async () => {
      const stylePropertyTreeElement = getTreeElement('position-area', 'bottom right');
      renderElementIntoDOM(stylePropertyTreeElement.listItemElement, {allowMultipleChildren: true});
      await updateTitle(stylePropertyTreeElement);
      assert.exists(stylePropertyTreeElement.valueElement);
      const icon = stylePropertyTreeElement.valueElement.querySelector('devtools-icon.position-area-swatch-icon');
      assert.exists(icon);
      const popoverHelper = stylePropertyTreeElement.stylesContainer().swatchPopoverHelper();
      const showSpy = sinon.spy(popoverHelper, 'show');
      icon.dispatchEvent(new MouseEvent('click', {bubbles: true}));
      sinon.assert.calledOnce(showSpy);
      const editor = showSpy.firstCall.args[0];
      assert.instanceOf(editor, InlineEditor.PositionAreaEditor.PositionAreaEditor);
      const applyStyleTextSpy = sinon.spy(stylePropertyTreeElement, 'applyStyleText');
      const newArea = InlineEditor.PositionAreaEditor.parsePositionArea('top left');
      assert.exists(newArea);
      editor.dispatchEventToListeners(InlineEditor.PositionAreaEditor.Events.POSITION_AREA_CHANGED, newArea);
      sinon.assert.calledOnceWithExactly(applyStyleTextSpy, 'position-area: top left', false);
    });
  });

  describe('PositionTryRenderer', () => {
    it('renders the position-try fallback values with correct styles', async () => {
      sinon.stub(matchedStyles, 'activePositionFallbackIndex').returns(1);
      sinon.stub(matchedStyles, 'positionTryRules').returns([]);
      const stylePropertyTreeElement = getTreeElement('position-try-fallbacks', '--top, --left, --bottom');
      await updateTitle(stylePropertyTreeElement);
      const values = stylePropertyTreeElement.valueElement?.querySelectorAll(':scope > devtools-widget > span');
      assert.exists(values);
      assert.strictEqual(values?.length, 3);
      assert.isTrue(values[0].classList.contains('inactive-value'));
      assert.isFalse(values[1].classList.contains('inactive-value'));
      assert.isTrue(values[2].classList.contains('inactive-value'));
    });

    it('renders the position-try correctly with keyword', async () => {
      sinon.stub(matchedStyles, 'activePositionFallbackIndex').returns(1);
      sinon.stub(matchedStyles, 'positionTryRules').returns([]);
      const stylePropertyTreeElement =
          getTreeElement('position-try', '/* comment */ most-height --top, --left, --bottom');
      await updateTitle(stylePropertyTreeElement);
      const values = stylePropertyTreeElement.valueElement?.querySelectorAll(
          ':scope > devtools-widget > span:has(> .link-swatch)');
      assert.exists(values);
      assert.strictEqual(values?.length, 3);
      assert.isTrue(values[0].classList.contains('inactive-value'));
      assert.isFalse(values[1].classList.contains('inactive-value'));
      assert.isTrue(values[2].classList.contains('inactive-value'));
    });

    it('does not mark !important as inactive when the last fallback is inactive', async () => {
      sinon.stub(matchedStyles, 'activePositionFallbackIndex').returns(0);
      sinon.stub(matchedStyles, 'positionTryRules').returns([]);
      const stylePropertyTreeElement =
          getTreeElement('position-try-fallbacks', '--top, flip-block, --bottom !important');
      await updateTitle(stylePropertyTreeElement);
      assert.exists(stylePropertyTreeElement.valueElement);
      assert.strictEqual(stylePropertyTreeElement.valueElement.innerText, '--top, flip-block, --bottom !important');
      const spans =
          stylePropertyTreeElement.valueElement.querySelectorAll<HTMLSpanElement>(':scope > devtools-widget > span');
      assert.deepEqual(Array.from(spans, span => ({
                                           text: span.innerText,
                                           inactive: span.classList.contains('inactive-value'),
                                         })),
                       [
                         {text: '--top', inactive: false},
                         {text: ', flip-block', inactive: true},
                         {text: ', --bottom', inactive: true},
                         {text: '!important', inactive: false},
                       ]);
    });

    it('renders the position-try swatch in default and forced states', async () => {
      const forcedOptionStub = sinon.stub(matchedStyles.cssModel(), 'forcedPositionTryOption').returns(undefined);
      const stylePropertyTreeElement = getTreeElement('position-try-fallbacks', '--top, --left');

      await updateTitle(stylePropertyTreeElement);
      let swatch = stylePropertyTreeElement.valueElement?.querySelector<Icon>('.position-try-swatch-icon');
      assert.exists(swatch);
      assert.strictEqual(swatch.name, 'layers');
      assert.isFalse(swatch.classList.contains('toggled'));

      forcedOptionStub.returns(0);
      await updateTitle(stylePropertyTreeElement);
      swatch = stylePropertyTreeElement.valueElement?.querySelector<Icon>('.position-try-swatch-icon');
      assert.exists(swatch);
      assert.strictEqual(swatch.name, 'layers-filled');
      assert.isTrue(swatch.classList.contains('toggled'));

      forcedOptionStub.returns(2);
      await updateTitle(stylePropertyTreeElement);
      swatch = stylePropertyTreeElement.valueElement?.querySelector<Icon>('.position-try-swatch-icon');
      assert.exists(swatch);
      assert.strictEqual(swatch.name, 'layers-filled');
      assert.isTrue(swatch.classList.contains('toggled'));

      stylePropertyTreeElement.setOverloaded(true);
      await updateTitle(stylePropertyTreeElement);
      swatch = stylePropertyTreeElement.valueElement?.querySelector<Icon>('.position-try-swatch-icon');
      assert.isNull(swatch);
    });

    it('opens a context menu with fallback options and forces the selected option', async () => {
      const node = matchedStyles.node();
      assert.exists(node);
      const forcedOptionStub = sinon.stub(matchedStyles.cssModel(), 'forcedPositionTryOption').returns(undefined);
      const forceOptionSpy = sinon.stub(matchedStyles.cssModel(), 'forcePositionTryOption');
      let shownMenu: LegacyUI.ContextMenu.ContextMenu|undefined;
      sinon.stub(LegacyUI.ContextMenu.ContextMenu.prototype, 'show')
          .callsFake(async function(this: LegacyUI.ContextMenu.ContextMenu) {
            shownMenu = this;
          });

      const stylePropertyTreeElement =
          getTreeElement('position-try', '/* comment */ most-height --top, flip-block, --bottom');
      await updateTitle(stylePropertyTreeElement);
      const swatch = stylePropertyTreeElement.valueElement?.querySelector<Icon>('.position-try-swatch-icon');
      assert.exists(swatch);

      swatch.click();
      assert.exists(shownMenu);
      const items = shownMenu.defaultSection().items;
      assert.deepEqual(items.map(item => {
        const descriptor = item.buildDescriptor();
        return {type: descriptor.type, label: descriptor.label, checked: descriptor.checked};
      }),
                       [
                         {type: 'checkbox', label: 'Default', checked: true},
                         {type: 'checkbox', label: 'Base', checked: false},
                         {type: 'separator', label: undefined, checked: undefined},
                         {type: 'checkbox', label: '--top', checked: false},
                         {type: 'checkbox', label: 'flip-block', checked: false},
                         {type: 'checkbox', label: '--bottom', checked: false},
                       ]);

      shownMenu.invokeHandler(items[1].id());
      sinon.assert.calledOnceWithExactly(forceOptionSpy, node, 0);

      shownMenu.invokeHandler(items[3].id());
      sinon.assert.calledWithExactly(forceOptionSpy, node, 1);

      shownMenu.invokeHandler(items[4].id());
      sinon.assert.calledWithExactly(forceOptionSpy, node, 2);

      shownMenu.invokeHandler(items[0].id());
      sinon.assert.calledWithExactly(forceOptionSpy, node, undefined);

      forcedOptionStub.returns(0);
      swatch.click();
      assert.exists(shownMenu);
      assert.deepEqual(shownMenu.defaultSection().items.map(item => item.buildDescriptor().checked),
                       [false, true, undefined, false, false, false]);

      forcedOptionStub.returns(2);
      swatch.click();
      assert.exists(shownMenu);
      assert.deepEqual(shownMenu.defaultSection().items.map(item => item.buildDescriptor().checked),
                       [false, false, undefined, false, true, false]);
    });
  });

  describe('LengthRenderer', () => {
    it('shows a popover with pixel values for relative units', async () => {
      connection.setHandler('CSS.resolveValues', null);
      connection.setSuccessHandler('CSS.resolveValues',
                                   (request: Protocol.CSS.ResolveValuesRequest) =>
                                       ({results: request.values.map(v => v === '2em' ? '15px' : v)}));
      const cssModel = new SDK.CSSModel.CSSModel(createTarget({connection}));
      const domModel = cssModel.domModel();
      const node = new SDK.DOMModel.DOMNode(domModel);
      node.id = 0 as Protocol.DOM.NodeId;
      LegacyUI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);
      computedStyleModel.node = node;
      const stylePropertyTreeElement = getTreeElement('property', '5px 2em');
      connection.setHandler('CSS.getComputedStyleForNode', null);
      connection.setSuccessHandler('CSS.getComputedStyleForNode',
                                   () => ({computedStyle: {}} as Protocol.CSS.GetComputedStyleForNodeResponse));

      await stylePropertyTreeElement.onpopulate();
      await updateTitle(stylePropertyTreeElement);
      const popover = stylePropertyTreeElement.valueElement?.querySelector('devtools-tooltip');
      assert.exists(popover);
      const popoverOpenSpy = spyCall(Elements.StylePropertyTreeElement.LengthRenderer.prototype, 'getTooltipValue');
      popover.showPopover();
      await (await popoverOpenSpy).result;
      await someMutations(popover);
      assert.strictEqual(popover.deepInnerText(), '15px');
    });

    it('passes the property name to evaluations', async () => {
      const cssModel = stylesSidebarPane.cssModel();
      assert.exists(cssModel);
      const resolveValuesStub = sinon.stub(cssModel, 'resolveValues').resolves([]);
      const stylePropertyTreeElement = getTreeElement('left', '2%');
      await updateTitle(stylePropertyTreeElement);
      stylePropertyTreeElement.valueElement?.querySelector('devtools-tooltip')?.showPopover();

      sinon.assert.calledOnce(resolveValuesStub);
      assert.strictEqual(resolveValuesStub.args[0][0], 'left');
    });

    it('uses the right longhand name in length shorthands', async () => {
      const cssModel = stylesSidebarPane.cssModel();
      assert.exists(cssModel);
      const resolveValuesStub = sinon.stub(cssModel, 'resolveValues').resolves([]);

      for (const shorthand of Elements.StylePropertyTreeElement.SHORTHANDS_FOR_PERCENTAGES) {
        const longhands = SDK.CSSMetadata.cssMetadata().getLonghands(shorthand);
        assert.exists(longhands);
        const stylePropertyTreeElement = getTreeElement(shorthand, longhands.map((_, i) => `${i * 2}%`).join(' '));
        await updateTitle(stylePropertyTreeElement);

        const resolvedValues: Array<string|undefined> = [];
        const expectedCalls = expectCalled(resolveValuesStub, {
          callCount: longhands.length,
          fakeFn: (name, nodeIds, ...values) => {
            resolvedValues.push(name);
            return Promise.resolve(values.slice(0));
          },
        });
        const tooltips = stylePropertyTreeElement.valueElement?.querySelectorAll('devtools-tooltip');
        assert.exists(tooltips);
        assert.lengthOf(tooltips, longhands.length);
        tooltips.forEach(t => t.showPopover());

        await expectedCalls;

        assert.deepEqual(resolvedValues, longhands);
        resolveValuesStub.resetHistory();
      }
    });

    it('uses the right longhand name in length shorthands inside of substitutions during tracing', async () => {
      const cssModel = stylesSidebarPane.cssModel();
      assert.exists(cssModel);
      const resolveValuesStub = sinon.stub(cssModel, 'resolveValues').callsFake((name, nodeId, ...values) => {
        return Promise.resolve(values.map(v => v === '20%' ? '100px' : v));
      });

      const customPropertyDef = addProperty('--left', '20%');
      mockVariableMap['--left'] = customPropertyDef;
      const stylePropertyTreeElement = getTreeElement('padding', '10px var(--left)');
      await updateTitle(stylePropertyTreeElement);

      assert.exists(stylePropertyTreeElement.valueElement);

      const tooltip = stylePropertyTreeElement.valueElement.querySelector('devtools-tooltip');
      const performUpdateStub = sinon.stub(Elements.CSSValueTraceView.CSSValueTraceView.prototype, 'performUpdate');
      const performUpdatePromise = new Promise<void>(resolve => performUpdateStub.callsFake(() => {
        performUpdateStub.callThrough();
        resolve();
      }));
      tooltip?.showPopover();
      await performUpdatePromise;
      const args = resolveValuesStub.args.map(args => args[0]);
      assert.deepEqual(args, ['padding-right']);
      resolveValuesStub.resetHistory();
    });
  });

  describe('MathFunctionRenderer', () => {
    it('strikes out non-selected values', async () => {
      connection.setHandler('CSS.resolveValues', null);
      connection.setSuccessHandler('CSS.resolveValues', (request: Protocol.CSS.ResolveValuesRequest) => {
        const stripCalc = (v: string) => {
          const match = v.match(/^calc\((.*)\)$/);
          return match ? match[1] : v;
        };
        return {
          results: request.values.map(value => {
            // The first value passed is the entire function expression (e.g. min(5em, 4px, 8pt)).
            // We mock the browser resolving the whole function's result to '4px'.
            if (value.startsWith('min')) {
              return '4px';
            }
            // Subsequent values are the individual arguments wrapped in calc() (e.g. calc(5em)).
            // We strip calc() to simulate the mock browser resolving the inner unit values to px.
            const innerValue = stripCalc(value.trim());
            return innerValue.replaceAll(/(em|pt)$/g, 'px');
          }),
        };
      });
      const strikeOutSpy =
          sinon.spy(Elements.StylePropertyTreeElement.MathFunctionRenderer.prototype, 'applyMathFunction');
      const stylePropertyTreeElement = getTreeElement('width', 'min(5em, 4px, 8pt)');
      await updateTitle(stylePropertyTreeElement);

      sinon.assert.calledOnce(strikeOutSpy);
      await Promise.all(strikeOutSpy.returnValues);
      const args = stylePropertyTreeElement.valueElement?.querySelectorAll(
                       ':scope > devtools-widget > span > span:not(.tracing-anchor)') as NodeListOf<HTMLSpanElement>;
      assert.lengthOf(args, 3);
      assert.deepEqual(
          Array.from(args.values()).map(arg => arg.classList.contains('inactive-value')), [true, false, true]);
    });

    it('does not strike out active values inside math functions when arithmetic is used', async () => {
      connection.setHandler('CSS.resolveValues', null);
      connection.setSuccessHandler('CSS.resolveValues', (request: Protocol.CSS.ResolveValuesRequest) => {
        return {
          results: request.values.map(val => {
            const trimmed = val.trim();
            // The first value passed is the entire max() expression.
            // We mock the browser resolving it to '8px'.
            if (trimmed.startsWith('max(')) {
              return '8px';
            }
            // Subsequent values are the individual arguments. If they are properly wrapped in calc()
            // they resolve successfully. Otherwise, they are invalid standalone values and return "".
            if (trimmed === 'calc(48px - 40px)') {
              return '8px';
            }
            if (trimmed === '48px - 40px') {
              // Simulate backend failing to parse standalone math expression (without calc())
              return '';
            }
            if (trimmed === 'calc(0px)' || trimmed === '0px') {
              return '0px';
            }
            return '';
          }),
        };
      });
      const strikeOutSpy =
          sinon.spy(Elements.StylePropertyTreeElement.MathFunctionRenderer.prototype, 'applyMathFunction');
      const stylePropertyTreeElement = getTreeElement('margin-block', 'max(48px - 40px, 0px)');
      await updateTitle(stylePropertyTreeElement);

      sinon.assert.calledOnce(strikeOutSpy);
      await Promise.all(strikeOutSpy.returnValues);
      const args = stylePropertyTreeElement.valueElement?.querySelectorAll(
                       ':scope > devtools-widget > span > span:not(.tracing-anchor)') as NodeListOf<HTMLSpanElement>;
      assert.lengthOf(args, 2);
      assert.deepEqual(Array.from(args.values()).map(arg => arg.classList.contains('inactive-value')), [false, true]);
    });

    it('shows a value tracing tooltip on the calc function', async () => {
      for (const property of ['calc(1px + 2px)', 'min(1px, 2px)', 'max(3px, 1px)']) {
        const stylePropertyTreeElement = getTreeElement('width', property);
        await updateTitle(stylePropertyTreeElement);
        assert.exists(stylePropertyTreeElement.valueElement);
        const tooltip = stylePropertyTreeElement.valueElement.querySelector('devtools-tooltip');
        assert.exists(tooltip);
        const widget = tooltip.firstElementChild && LegacyUI.Widget.Widget.get(tooltip.firstElementChild);
        assert.instanceOf(widget, Elements.CSSValueTraceView.CSSValueTraceView);
        stylePropertyTreeElement.valueElement.remove();
      }
    });

    it('shows the original text during tracing when evaluation fails', async () => {
      connection.setHandler('CSS.resolveValues', null);
      connection.setSuccessHandler(
          'CSS.resolveValues',
          (request: Protocol.CSS.ResolveValuesRequest) => ({results: request.values.map(() => '')}));
      const evaluationSpy =
          sinon.spy(Elements.StylePropertyTreeElement.MathFunctionRenderer.prototype, 'applyEvaluation');
      const property = addProperty('width', 'calc(1 + 1)');

      const viewFunction = sinon.stub<Parameters<Elements.CSSValueTraceView.View>>();
      const view = new Elements.CSSValueTraceView.CSSValueTraceView(undefined, viewFunction);
      await view.showTrace(
          property, null, matchedStyles, new Map(),
          Elements.StylePropertyTreeElement.getPropertyRenderers(
              property.name, property.ownerStyle, stylesSidebarPane, matchedStyles, null, new Map(), null),
          false, 0, false);
      await view.updateComplete;

      sinon.assert.calledOnce(evaluationSpy);
      assert.isNull(await evaluationSpy.returnValues[0]);
      sinon.assert.calledOnce(viewFunction);
      const {evaluations} = viewFunction.args[0][0];
      assert.deepEqual(evaluations.flat().map(line => {
        const div = document.createElement('div');
        render(line, div);
        return div.textContent;
      }),
                       ['calc(1 + 1)']);
    });

    it('should try to resolve the values for the correct property name', async () => {
      const cssModel = stylesSidebarPane.cssModel();
      assert.exists(cssModel);
      const resolveValuesStub = sinon.stub(cssModel, 'resolveValues').resolves([]);
      const property = addProperty('width', 'calc(1 + 1)');

      const view = new Elements.CSSValueTraceView.CSSValueTraceView(undefined, () => {});
      await view.showTrace(
          property, null, matchedStyles, new Map(),
          Elements.StylePropertyTreeElement.getPropertyRenderers(
              property.name, property.ownerStyle, stylesSidebarPane, matchedStyles, null, new Map(), null),
          false, 0, false);

      sinon.assert.calledOnce(resolveValuesStub);
      assert.strictEqual(resolveValuesStub.args[0][0], 'width');
    });
  });

  describe('AutoBaseRenderer', () => {
    it('strikes out non-selected values', async () => {
      const stylePropertyTreeElement = getTreeElement('display', '-internal-auto-base(inline, block)');

      await updateTitle(stylePropertyTreeElement);

      let args = stylePropertyTreeElement.valueElement?.querySelectorAll('span') as NodeListOf<HTMLSpanElement>;
      assert.lengthOf(args, 5);
      assert.deepEqual(
          Array.from(args.values()).map(arg => arg.classList.contains('inactive-value')),
          [false, false, false, true, false]);

      stylePropertyTreeElement.setComputedStyleExtraFields({isAppearanceBase: true});
      await updateTitle(stylePropertyTreeElement);

      args = stylePropertyTreeElement.valueElement?.querySelectorAll('span') as NodeListOf<HTMLSpanElement>;
      assert.lengthOf(args, 5);
      assert.deepEqual(
          Array.from(args.values()).map(arg => arg.classList.contains('inactive-value')),
          [false, true, false, false, false]);
    });
  });

  describe('EnvFunctionRenderer', () => {
    it('strikes out non-selected values', async () => {
      const stylePropertyTreeElement = getTreeElement('--env', 'env(a, b) env(c, b)');
      await updateTitle(stylePropertyTreeElement);

      const args = stylePropertyTreeElement.valueElement?.querySelectorAll('span')
                       .values()
                       .filter(span => ['a', 'b', 'c'].includes(span.textContent))
                       .toArray();
      assert.exists(args);
      assert.lengthOf(args, 4);
      assert.deepEqual(
          Array.from(args.values()).map(arg => arg.classList.contains('inactive-value')), [false, true, true, false]);
    });

    it('shows a value tracing tooltip', async () => {
      const stylePropertyTreeElement = getTreeElement('--env', 'env(a, b) env(c, b)');
      await updateTitle(stylePropertyTreeElement);
      assert.exists(stylePropertyTreeElement.valueElement);
      const tooltips = stylePropertyTreeElement.valueElement.querySelectorAll('devtools-tooltip');
      assert.lengthOf(tooltips, 2);
      const anchors = stylePropertyTreeElement.valueElement.querySelectorAll('.tracing-anchor');
      assert.lengthOf(anchors, 2);
      assert.deepEqual(anchors.values().map(anchor => anchor.textContent).toArray(), ['env', 'env']);
    });
  });

  describe('Autocompletion', function(this: Mocha.Suite) {
    let promptStub: sinon.SinonStub<Parameters<Elements.StylesSidebarPane.CSSPropertyPrompt['initialize']>>;
    beforeEach(async () => {
      promptStub = sinon.stub(Elements.StylesSidebarPane.CSSPropertyPrompt.prototype, 'initialize').resolves([]);

      const gridNode = LegacyUI.Context.Context.instance().flavor(SDK.DOMModel.DOMNode);
      const currentNode = new SDK.DOMModel.DOMNode(cssModel.domModel());
      currentNode.id = 1 as Protocol.DOM.NodeId;
      currentNode.parentNode = gridNode;
      LegacyUI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, currentNode);
      computedStyleModel.node = currentNode;
    });

    function suggestions() {
      assert.lengthOf(promptStub.args, 1);
      return promptStub.args[0][0].call(null, '', '', false);
    }

    function setParentComputedStyle(style: Record<string, string>) {
      const computedStyle = Object.keys(style).map(name => ({name, value: style[name]}));
      connection.setHandler('CSS.getComputedStyleForNode', null);
      connection.setSuccessHandler('CSS.getComputedStyleForNode', ({nodeId}) => {
        if (nodeId === 0) {
          return {computedStyle} as Protocol.CSS.GetComputedStyleForNodeResponse;
        }
        return {} as Protocol.CSS.GetComputedStyleForNodeResponse;
      });
    }

    it('includes grid row names', async () => {
      setParentComputedStyle({display: 'grid', 'grid-template-rows': '[row-name] 1fr [row-name-2]'});
      const stylePropertyTreeElement = getTreeElement('grid-row', 'somename');
      await stylePropertyTreeElement.onpopulate();
      stylePropertyTreeElement.updateTitle();
      stylePropertyTreeElement.startEditingValue();
      const autocompletions = await suggestions();
      assert.deepEqual(autocompletions.map(({text}) => text), [
        'row-name',
        'row-name-2',
        'auto',
        'inherit',
        'initial',
        'revert',
        'revert-layer',
        'revert-rule',
        'unset',
      ]);
    });

    it('includes grid column names', async () => {
      setParentComputedStyle({display: 'grid', 'grid-template-columns': '[col-name] 1fr [col-name-2]'});
      const stylePropertyTreeElement = getTreeElement('grid-column', 'somename');
      await stylePropertyTreeElement.onpopulate();
      stylePropertyTreeElement.updateTitle();
      stylePropertyTreeElement.startEditingValue();
      const autocompletions = await suggestions();
      assert.deepEqual(autocompletions.map(({text}) => text), [
        'col-name',
        'col-name-2',
        'auto',
        'inherit',
        'initial',
        'revert',
        'revert-layer',
        'revert-rule',
        'unset',
      ]);
    });

    it('includes grid area names', async () => {
      setParentComputedStyle({display: 'grid', 'grid-template-areas': '"area-name-a area-name-b" "area-name-c ."'});
      const stylePropertyTreeElement = getTreeElement('grid-area', 'somename');
      await stylePropertyTreeElement.onpopulate();
      stylePropertyTreeElement.updateTitle();
      stylePropertyTreeElement.startEditingValue();
      const autocompletions = await suggestions();
      assert.deepEqual(autocompletions.map(({text}) => text), [
        'area-name-a',
        'area-name-b',
        'area-name-c',
        'auto',
        'inherit',
        'initial',
        'revert',
        'revert-layer',
        'revert-rule',
        'unset',
      ]);
    });

    it('includes image function keyword suggestions for background-image', async () => {
      setParentComputedStyle({});
      const stylePropertyTreeElement = getTreeElement('background-image', '');
      await stylePropertyTreeElement.onpopulate();
      stylePropertyTreeElement.updateTitle();
      stylePropertyTreeElement.startEditingValue();
      const autocompletions = await suggestions();
      assert.includeMembers(autocompletions.map(({text}) => text), [
        'conic-gradient(from 45deg, red, orange, yellow, green, teal, blue, purple)',
        'repeating-conic-gradient(black 0deg 25%, white 0deg 50%)',
        'image-set(url("") 1x, url("") 2x)',
        'cross-fade(url("") 50%, url("") 50%)',
      ]);
    });

    it('includes auto keyword suggestions for border-image-width', async () => {
      setParentComputedStyle({});
      const stylePropertyTreeElement = getTreeElement('border-image-width', '');
      await stylePropertyTreeElement.onpopulate();
      stylePropertyTreeElement.updateTitle();
      stylePropertyTreeElement.startEditingValue();
      const autocompletions = await suggestions();
      assert.includeMembers(autocompletions.map(({text}) => text), [
        'auto',
      ]);
    });

    it('includes fill keyword suggestions for border-image-slice', async () => {
      setParentComputedStyle({});
      const stylePropertyTreeElement = getTreeElement('border-image-slice', '');
      await stylePropertyTreeElement.onpopulate();
      stylePropertyTreeElement.updateTitle();
      stylePropertyTreeElement.startEditingValue();
      const autocompletions = await suggestions();
      assert.includeMembers(autocompletions.map(({text}) => text), [
        'fill 10%',
      ]);
    });

    it('includes border-image keyword suggestions', async () => {
      setParentComputedStyle({});
      const stylePropertyTreeElement = getTreeElement('border-image', '');
      await stylePropertyTreeElement.onpopulate();
      stylePropertyTreeElement.updateTitle();
      stylePropertyTreeElement.startEditingValue();
      const autocompletions = await suggestions();
      assert.includeMembers(autocompletions.map(({text}) => text), [
        'fill 10%',
        'image-set(url("") 1x, url("") 2x)',
        'cross-fade(url("") 50%, url("") 50%)',
      ]);
    });

    it('includes text-wrap keyword suggestions', async () => {
      setParentComputedStyle({});
      const stylePropertyTreeElement = getTreeElement('text-wrap', '');
      await stylePropertyTreeElement.onpopulate();
      stylePropertyTreeElement.updateTitle();
      stylePropertyTreeElement.startEditingValue();
      const autocompletions = await suggestions();
      assert.deepEqual(autocompletions.map(({text}) => text), [
        'auto',
        'balance',
        'nowrap',
        'pretty',
        'stable',
        'wrap',
        'inherit',
        'initial',
        'revert',
        'revert-layer',
        'revert-rule',
        'unset',
      ]);
    });
  });

  it('reopens open tooltips on updates', async () => {
    const openTooltipStub = sinon.stub(Tooltips.Tooltip.Tooltip.prototype, 'showPopover');
    const openTooltipPromise1 = new Promise<unknown>(r => openTooltipStub.callsFake(r));
    const stylePropertyTreeElement = getTreeElement('color', 'color-mix(in srgb, red, blue)');
    await updateTitle(stylePropertyTreeElement);
    assert.exists(stylePropertyTreeElement.valueElement);
    const tooltip = stylePropertyTreeElement.valueElement.querySelector<Tooltips.Tooltip.Tooltip>(
        'devtools-tooltip:not([jslogcontext="elements.css-value-trace"])');
    assert.exists(tooltip);
    tooltip.showTooltip();
    await openTooltipPromise1;
    stylePropertyTreeElement.valueElement.remove();

    const openTooltipPromise2 = new Promise<unknown>(r => openTooltipStub.callsFake(r));
    await updateTitle(stylePropertyTreeElement);
    assert.exists(stylePropertyTreeElement.valueElement);
    const tooltip2 = stylePropertyTreeElement.valueElement.querySelector<Tooltips.Tooltip.Tooltip>(
        'devtools-tooltip:not([jslogcontext="elements.css-value-trace"])');
    assert.exists(tooltip2);
    await openTooltipPromise2;
    assert.notStrictEqual(tooltip, tooltip2);
  });

  it('shows a property docs tooltip', async () => {
    const webCustomDataStub = sinon.createStubInstance(Elements.WebCustomData.WebCustomData);
    webCustomDataStub.findCssProperty.returns({name: 'color', description: 'test color'});
    sinon.stub(stylesSidebarPane, 'webCustomData').get(() => webCustomDataStub);
    Common.Settings.Settings.instance()
        .resolve(SettingsUI.ElementsSettings.showCSSPropertyDocumentationOnHoverSettingDescriptor)
        .set(false);
    const treeElementWithoutTooltip = getTreeElement('color', 'blue');
    treeElementWithoutTooltip.treeOutline = new LegacyUI.TreeOutline.TreeOutline();
    await updateTitle(treeElementWithoutTooltip);
    assert.notExists(treeElementWithoutTooltip.listItemElement.querySelector(
        'devtools-tooltip[jslogcontext="elements.css-property-doc"]'));

    Common.Settings.Settings.instance()
        .resolve(SettingsUI.ElementsSettings.showCSSPropertyDocumentationOnHoverSettingDescriptor)
        .set(true);
    const treeElementWithTooltip = getTreeElement('color', 'blue');
    treeElementWithTooltip.treeOutline = new LegacyUI.TreeOutline.TreeOutline();
    stylesSidebarPane.contentElement.appendChild(treeElementWithTooltip.listItemElement);
    renderElementIntoDOM(stylesSidebarPane, {allowMultipleChildren: true});
    await updateTitle(treeElementWithTooltip);
    const tooltip = treeElementWithTooltip.listItemElement.querySelector(
        'devtools-tooltip[jslogcontext="elements.css-property-doc"]');
    assert.instanceOf(tooltip, Tooltips.Tooltip.Tooltip);

    tooltip.showPopover();
    assert.isTrue(tooltip.open);
    assert.exists(tooltip.firstElementChild);
    tooltip.hidePopover();
    assert.isFalse(tooltip.open);

    Common.Settings.Settings.instance()
        .resolve(SettingsUI.ElementsSettings.showCSSPropertyDocumentationOnHoverSettingDescriptor)
        .set(false);
    tooltip.showPopover();
    assert.isFalse(tooltip.open);

    await updateTitle(treeElementWithTooltip);
  });

  it('does not show a variable tooltip on custom property names in function rules', async () => {
    Common.Settings.Settings.instance()
        .resolve(SettingsUI.ElementsSettings.showCSSPropertyDocumentationOnHoverSettingDescriptor)
        .set(true);
    const stylePropertyTreeElement = await getTreeElementForFunctionRule('--func', 'red', '--foo');
    stylePropertyTreeElement.treeOutline = new LegacyUI.TreeOutline.TreeOutline();
    await updateTitle(stylePropertyTreeElement);
    assert.exists(stylePropertyTreeElement.nameElement);
    assert.notExists(stylePropertyTreeElement.nameElement.getAttribute('aria-details'));
    assert.exists(stylePropertyTreeElement.nameElement.parentElement);
    assert.notExists(stylePropertyTreeElement.nameElement.parentElement.querySelector('devtools-tooltip'));
  });

  it('attaches property-name tooltips for property names with escapes, comments, and punctuation', async () => {
    Common.Settings.Settings.instance()
        .resolve(SettingsUI.ElementsSettings.showCSSPropertyDocumentationOnHoverSettingDescriptor)
        .set(true);
    const localMatchedStyles = await getMatchedStyles({
      connection,
      cssModel,
      matchedPayload: [ruleMatch('div',
                                 [
                                   {name: '--foo\\/bar', value: '1'},
                                   {name: '--foo/bar', value: '2'},
                                   {name: '--foo:bar', value: '3'},
                                   {name: 'color /* "x" */', value: 'red'},
                                 ])],
    });
    const section = new Elements.StylePropertiesSection.StylePropertiesSection(
        stylesSidebarPane, localMatchedStyles, localMatchedStyles.nodeStyles()[0], 0, null, null, null);
    renderElementIntoDOM(section.element, {allowMultipleChildren: true});
    await LegacyUI.Widget.Widget.allUpdatesComplete;

    const children = section.propertiesTreeOutline.rootElement().children();
    assert.lengthOf(children, 4);
    const tooltipIds: string[] = [];
    for (const child of children) {
      assert.instanceOf(child, Elements.StylePropertyTreeElement.StylePropertyTreeElement);
      const tooltip = child.listItemElement.querySelector('devtools-tooltip');
      assert.exists(tooltip);
      assert.strictEqual(tooltip.anchor, child.nameElement);
      assert.match(tooltip.id, /^[a-zA-Z0-9_-]+$/);
      tooltipIds.push(tooltip.id);
    }
    assert.strictEqual(new Set(tooltipIds).size, 4);
  });

  it('assigns unique tooltip ids when expanding var() shorthands alongside matching longhands and sibling shorthands',
     async () => {
       Common.Settings.Settings.instance()
           .resolve(SettingsUI.ElementsSettings.showCSSPropertyDocumentationOnHoverSettingDescriptor)
           .set(true);
       connection.setHandler('CSS.getLonghandProperties', null);
       connection.setHandler('CSS.getLonghandProperties', (request: Protocol.CSS.GetLonghandPropertiesRequest) => ({
                                                            result: {
                                                              longhandProperties: [
                                                                {name: 'margin-top', value: request.value},
                                                                {name: 'margin-right', value: request.value},
                                                              ],
                                                            },
                                                          }));
       const localMatchedStyles = await getMatchedStyles({
         connection,
         cssModel,
         matchedPayload: [ruleMatch('div',
                                    [
                                      {name: '--m1', value: '1px'},
                                      {name: '--m2', value: '2px'},
                                      {name: 'margin-top', value: '5px'},
                                      {name: 'margin', value: 'var(--m1)'},
                                      {name: 'margin', value: 'var(--m2)'},
                                    ])],
       });
       const section = new Elements.StylePropertiesSection.StylePropertiesSection(
           stylesSidebarPane, localMatchedStyles, localMatchedStyles.nodeStyles()[0], 0, null, null, null);
       renderElementIntoDOM(section.element, {allowMultipleChildren: true});

       const shorthands = section.propertiesTreeOutline.rootElement().children().filter(
           (child): child is Elements.StylePropertyTreeElement.StylePropertyTreeElement =>
               child instanceof Elements.StylePropertyTreeElement.StylePropertyTreeElement && child.name === 'margin');
       assert.lengthOf(shorthands, 2);
       for (const shorthand of shorthands) {
         await shorthand.onpopulate();
         shorthand.expand();
       }
       await LegacyUI.Widget.Widget.allUpdatesComplete;

       const expandedValues = shorthands.map(shorthand => {
         const firstLonghand = shorthand.childAt(0);
         assert.instanceOf(firstLonghand, Elements.StylePropertyTreeElement.StylePropertyTreeElement);
         const tooltip = firstLonghand.listItemElement.querySelector('devtools-tooltip');
         assert.exists(tooltip);
         assert.strictEqual(tooltip.anchor, firstLonghand.nameElement);
         return firstLonghand.valueElement?.innerText;
       });
       assert.deepEqual(expandedValues, ['1px', '2px']);

       const allTooltips =
           Array.from(section.propertiesTreeOutline.contentElement.querySelectorAll('devtools-tooltip'));
       const allIds = allTooltips.map(tooltip => tooltip.id);
       assert.lengthOf(section.propertiesTreeOutline.contentElement.querySelectorAll(
                           'devtools-tooltip[jslogcontext="elements.css-property-doc"]'),
                       7);
       assert.strictEqual(new Set(allIds).size, allIds.length);
     });

  it('correctly identifies when a semicolon terminates editing a property', () => {
    const inputText = '" " ( ) [ ] { } { ( ) } { [ ( " ) " ) ] } { [ } ] } ( " ) " )';
    const positions = '+--++--++--++--++------++----------------++--------++--------';
    // + identifies a position in which a semicolon should terminate editing
    for (let i = 0; i < inputText.length; i++) {
      const shouldCommit =
          Elements.StylePropertyTreeElement.StylePropertyTreeElement.shouldCommitValueSemicolon(inputText, i);
      assert.strictEqual(shouldCommit, positions[i] === '+', `\n${inputText}\n${' '.repeat(i)}^`);
    }
  });

  describe('AI suggestions', () => {
    it('renderActiveAiSuggestion applies suggestion to name and shows ghost text in value correctly when editing name',
       async () => {
         const applySuggestionSpy =
             sinon.spy(Elements.StylesSidebarPane.CSSPropertyPrompt.prototype, 'applySuggestion');
         const stylePropertyTreeElement = getTreeElement('', '');
         stylePropertyTreeElement.treeOutline = new LegacyUI.TreeOutline.TreeOutline();
         stylePropertyTreeElement.updateTitle();
         stylePropertyTreeElement.startEditingName();

         assert.exists(stylePropertyTreeElement.nameElement);
         stylePropertyTreeElement.nameElement.textContent = 'col';

         stylePropertyTreeElement.renderActiveAiSuggestion({name: 'color', value: 'red'});

         sinon.assert.calledOnce(applySuggestionSpy);
         assert.deepEqual(
             applySuggestionSpy.firstCall.args, [{text: 'color', disableAcceptSuggestionOnStopCharacters: true}, true]);
         const valueGhostElement = stylePropertyTreeElement.listItemElement.querySelector('.ghost-value-prediction');
         assert.exists(valueGhostElement);
         assert.strictEqual(valueGhostElement.textContent, 'red');
       });

    it('renderActiveAiSuggestion applies suggestion to value correctly when editing value', async () => {
      const applySuggestionSpy = sinon.spy(Elements.StylesSidebarPane.CSSPropertyPrompt.prototype, 'applySuggestion');
      const stylePropertyTreeElement = getTreeElement('color', '');
      stylePropertyTreeElement.updateTitle();
      stylePropertyTreeElement.startEditingValue();

      assert.exists(stylePropertyTreeElement.valueElement);
      stylePropertyTreeElement.valueElement.textContent = 'p';

      stylePropertyTreeElement.renderActiveAiSuggestion({name: 'color', value: 'purple'});

      sinon.assert.calledOnce(applySuggestionSpy);
      assert.deepEqual(
          applySuggestionSpy.firstCall.args, [{text: 'purple', disableAcceptSuggestionOnStopCharacters: true}, true]);
    });

    it('clearActiveAiSuggestion removes ghost text', async () => {
      const stylePropertyTreeElement = getTreeElement('', '');
      stylePropertyTreeElement.treeOutline = new LegacyUI.TreeOutline.TreeOutline();
      stylePropertyTreeElement.updateTitle();
      stylePropertyTreeElement.startEditingName();

      stylePropertyTreeElement.renderActiveAiSuggestion({name: 'color', value: 'red'});

      const valueGhostElement = stylePropertyTreeElement.listItemElement.querySelector('.ghost-value-prediction');
      assert.exists(valueGhostElement);
      assert.strictEqual(valueGhostElement.textContent, 'red');

      stylePropertyTreeElement.clearActiveAiSuggestion();

      assert.isNull(stylePropertyTreeElement.listItemElement.querySelector('.ghost-value-prediction'));
    });

    it('renderActiveAiSuggestion does not show ghost text when suggestion value matches existing value', async () => {
      const stylePropertyTreeElement = getTreeElement('color', 'red');
      stylePropertyTreeElement.treeOutline = new LegacyUI.TreeOutline.TreeOutline();
      stylePropertyTreeElement.updateTitle();
      stylePropertyTreeElement.startEditingName();

      stylePropertyTreeElement.renderActiveAiSuggestion({name: 'background-color', value: 'red'});

      const valueGhostElement = stylePropertyTreeElement.listItemElement.querySelector('.ghost-value-prediction');
      assert.isNull(valueGhostElement);
      assert.isFalse(stylePropertyTreeElement.listItemElement.classList.contains('not-parsed-ok'));
      assert.isFalse(stylePropertyTreeElement.listItemElement.classList.contains('invalid-property-value'));
    });

    it('clearActiveAiSuggestion restores original validation classes correctly', async () => {
      const stylePropertyTreeElement = getTreeElement('color', 'red');
      stylePropertyTreeElement.treeOutline = new LegacyUI.TreeOutline.TreeOutline();
      stylePropertyTreeElement.updateTitle();
      stylePropertyTreeElement.startEditingName();

      stylePropertyTreeElement.renderActiveAiSuggestion({name: 'background-color', value: 'blue'});

      assert.isTrue(stylePropertyTreeElement.listItemElement.classList.contains('not-parsed-ok'));
      assert.isTrue(stylePropertyTreeElement.listItemElement.classList.contains('invalid-property-value'));

      stylePropertyTreeElement.clearActiveAiSuggestion();

      assert.isFalse(stylePropertyTreeElement.listItemElement.classList.contains('not-parsed-ok'));
      assert.isFalse(stylePropertyTreeElement.listItemElement.classList.contains('invalid-property-value'));
    });

    it('commitAiSuggestion calls applyStyleText and ends editing', async () => {
      const stylePropertyTreeElement = getTreeElement('color', '');
      stylePropertyTreeElement.updateTitle();
      stylePropertyTreeElement.startEditingValue();

      const applyStyleTextStub = sinon.stub(stylePropertyTreeElement, 'applyStyleText').resolves();
      const editingEndedSpy = sinon.spy(stylePropertyTreeElement, 'editingEnded');

      await stylePropertyTreeElement.commitAiSuggestion('color: blue;');

      sinon.assert.calledOnceWithExactly(applyStyleTextStub, 'color: blue;', true);
      sinon.assert.calledOnce(editingEndedSpy);
    });

    it('formats grid area defining property value into multiline text when editing value', async () => {
      const stylePropertyTreeElement = getTreeElement('grid-template-areas', '\'a a\' \'b b\'');
      stylePropertyTreeElement.updateTitle();
      stylePropertyTreeElement.startEditingValue();
      assert.strictEqual(stylePropertyTreeElement.valueElement?.textContent, '\'a a\'\n\'b b\'');
    });
  });

  describe('Editing value', () => {
    it('editing property value triggers style update', async () => {
      const stylePropertyTreeElement = getTreeElement('font-size', '19px');
      const applyStyleTextStub = sinon.stub(stylePropertyTreeElement, 'applyStyleText').resolves();

      stylePropertyTreeElement.updateTitle();
      stylePropertyTreeElement.startEditingValue();

      assert.exists(stylePropertyTreeElement.valueElement);
      stylePropertyTreeElement.valueElement.textContent = '119px';
      await stylePropertyTreeElement.kickFreeFlowStyleEditForTest();

      sinon.assert.calledOnceWithExactly(applyStyleTextStub, 'font-size: 119px', false);
    });
  });

  it('re-enables a disabled property when edited', async () => {
    const treeElement = getTreeElement('font-weight', 'bold');
    treeElement.treeOutline = new LegacyUI.TreeOutline.TreeOutline();

    const cssModel = treeElement.property.ownerStyle.cssModel();
    sinon.stub(cssModel, 'cachedMatchedCascadeForNode').resolves(matchedStyles);

    // We manually set disabled and text to simulate a property that was already
    // disabled by the user or parser. This avoids triggering the protocol calls
    // that property.setDisabled(true) would make during the setup phase.
    treeElement.property.disabled = true;
    treeElement.property.text = '/* font-weight: bold; */';

    // Ensure the property and style have ranges and stylesheet ID so they are editable
    const style = treeElement.property.ownerStyle;
    style.styleSheetId = '1' as Protocol.DOM.StyleSheetId;
    style.cssText = treeElement.property.text || '';
    style.range = new TextUtils.TextRange.TextRange(0, 0, 0, style.cssText.length);
    treeElement.property.range = new TextUtils.TextRange.TextRange(0, 0, 0, style.cssText.length);

    // The updated stylesheet that would be sent from the backend once the user
    // has edited the value (and it is now re-enabled as a result)
    const updatedStylePayload: Protocol.CSS.CSSStyle = {
      styleSheetId: '1' as Protocol.DOM.StyleSheetId,
      cssProperties: [{
        name: 'font-weight',
        value: 'normal',
        disabled: false,
        range: {startLine: 0, startColumn: 0, endLine: 0, endColumn: 21},
      }],
      shorthandEntries: [],
      range: {startLine: 0, startColumn: 0, endLine: 0, endColumn: 21},
      cssText: 'font-weight: normal;',
    };

    // This is the main assertion: we check that the CSS sent to the backend does not include commented out CSS.
    const setStyleTextsHandler = sinon.spy((params: Protocol.CSS.SetStyleTextsRequest) => {
      assert.deepEqual(params.edits, [
        {
          styleSheetId: '1',
          range: {startLine: 0, startColumn: 0, endLine: 0, endColumn: 24},
          text: 'font-weight: normal;',
        },
      ]);
      return {styles: [updatedStylePayload]};
    });
    connection.setHandler('CSS.setStyleTexts', null);
    connection.setSuccessHandler('CSS.setStyleTexts', setStyleTextsHandler);

    // We must attach the element to the DOM because applyStyleText checks isConnected
    renderElementIntoDOM(treeElement.listItemElement);

    // Trigger the updating of the CSS property.
    await treeElement.property.setText('font-weight: normal;', false, false);

    // Ensure that the spy was called, which means our assertions about the property being enabled have been run.
    sinon.assert.calledOnce(setStyleTextsHandler);

    // Simulate the model update that normally happens via StyleSheetChanged events
    const edit = new SDK.CSSModel.Edit('1', style.range!, 'font-weight: normal;', updatedStylePayload);
    style.rebase(edit);

    // Update the property reference in the tree element, as rebase creates new instances
    const updatedProperty = style.propertyAt(treeElement.property.index);
    assert.isOk(updatedProperty);
    treeElement.property = updatedProperty;

    await updateTitle(treeElement);

    // Assert that the property is now enabled in the model and not shown as disabled to the user
    assert.isFalse(treeElement.property.disabled);
    // Assert that the UI reflects the enabled state
    assert.isFalse(treeElement.listItemElement.classList.contains('disabled'));
  });

  it('does not render new properties lazily even if the styles container allows it', () => {
    sinon.stub(stylesSidebarPane, 'shouldRenderLazily').returns(true);
    const trackForLazyRenderingSpy = sinon.spy(stylesSidebarPane, 'trackForLazyRendering');

    const stylePropertyTreeElement = getTreeElement('color', 'red');
    const section = stylePropertyTreeElement.section();
    section.propertiesTreeOutline.appendChild(stylePropertyTreeElement);

    sinon.assert.notCalled(trackForLazyRenderingSpy);
  });

  it('renders existing properties lazily if the styles container allows it', () => {
    sinon.stub(stylesSidebarPane, 'shouldRenderLazily').returns(true);
    const trackForLazyRenderingSpy = sinon.spy(stylesSidebarPane, 'trackForLazyRendering');

    const property = addProperty('color', 'red');
    const section = new Elements.StylePropertiesSection.StylePropertiesSection(
        new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel), matchedStyles, property.ownerStyle, 0,
        null, null, null);
    const stylePropertyTreeElement = new Elements.StylePropertyTreeElement.StylePropertyTreeElement({
      stylesContainer: stylesSidebarPane,
      section,
      matchedStyles,
      property,
      isShorthand: false,
      inherited: false,
      overloaded: false,
      newProperty: false,
    });
    section.propertiesTreeOutline.appendChild(stylePropertyTreeElement);

    sinon.assert.calledOnce(trackForLazyRenderingSpy);
  });

  it('untracks and eagerly renders when starting editing on a lazily rendered property', () => {
    sinon.stub(stylesSidebarPane, 'shouldRenderLazily').returns(true);
    const untrackForLazyRenderingSpy = sinon.spy(stylesSidebarPane, 'untrackForLazyRendering');

    const property = addProperty('color', 'red');
    const section = new Elements.StylePropertiesSection.StylePropertiesSection(
        stylesSidebarPane, matchedStyles, property.ownerStyle, 0, null, null, null);
    const stylePropertyTreeElement = new Elements.StylePropertyTreeElement.StylePropertyTreeElement({
      stylesContainer: stylesSidebarPane,
      section,
      matchedStyles,
      property,
      isShorthand: false,
      inherited: false,
      overloaded: false,
      newProperty: false,
    });
    section.propertiesTreeOutline.appendChild(stylePropertyTreeElement);
    renderElementIntoDOM(section.element);

    stylePropertyTreeElement.startEditingName();

    sinon.assert.calledOnce(untrackForLazyRenderingSpy);
  });

  it('applies overflow-wrap: break-word to tree outline list items for long values', async () => {
    // Create a very long value without spaces that would otherwise overflow.
    const longValue = '9'.repeat(500) + 'px';
    const stylePropertyTreeElement = getTreeElement('width', longValue);
    const section = stylePropertyTreeElement.section();
    section.propertiesTreeOutline.appendChild(stylePropertyTreeElement);
    renderElementIntoDOM(section.element);
    await updateTitle(stylePropertyTreeElement);

    const li = section.propertiesTreeOutline.shadowRoot.querySelector('.tree-outline li');
    assert.exists(li);
    const computedStyle = getComputedStyle(li);
    assert.strictEqual(computedStyle.overflowWrap, 'break-word');
  });

  it('keeps each color swatch on the same line as its color code when wrapping', async () => {
    const stylePropertyTreeElement = getTreeElement('color', 'color-mix(in srgb, #1a73e8, #e91e63)');
    const section = stylePropertyTreeElement.section();
    section.propertiesTreeOutline.appendChild(stylePropertyTreeElement);
    section.element.style.width = '1000px';
    renderElementIntoDOM(section.element, {includeCommonStyles: true});
    const valueElement = await updateTitle(stylePropertyTreeElement);

    const li = stylePropertyTreeElement.listItemElement;
    li.style.boxSizing = 'border-box';
    const swatches = valueElement.querySelectorAll('devtools-color-swatch');
    assert.lengthOf(swatches, 2);
    const firstSwatch = swatches[0];
    const secondSwatch = swatches[1];

    function assertSecondSwatchWrapsWith(getCodeFirstLine: () => DOMRect | undefined): void {
      li.style.width = '1000px';
      // Leave enough room on the first line for the second swatch box alone, but not for its color code.
      const wideLiRect = li.getBoundingClientRect();
      const wideSecondSwatchRect = secondSwatch.getBoundingClientRect();
      assert.isAbove(wideSecondSwatchRect.width, 0);
      li.style.width = `${Math.ceil(wideSecondSwatchRect.right - wideLiRect.left) + 4}px`;

      const firstSwatchRect = firstSwatch.getBoundingClientRect();
      const secondSwatchRect = secondSwatch.getBoundingClientRect();
      const secondCodeFirstLine = getCodeFirstLine();
      assert.isOk(secondCodeFirstLine);
      assert.isAbove(secondCodeFirstLine.width, 0);
      assert.isAbove(secondSwatchRect.top, firstSwatchRect.top + firstSwatchRect.height / 2);
      const swatchMidY = secondSwatchRect.top + secondSwatchRect.height / 2;
      const codeMidY = secondCodeFirstLine.top + secondCodeFirstLine.height / 2;
      assert.isBelow(Math.abs(swatchMidY - codeMidY), secondCodeFirstLine.height / 2);
    }

    const secondCode = secondSwatch.nextElementSibling;
    assert.isOk(secondCode);
    assert.strictEqual(secondCode.textContent, '#e91e63');
    assertSecondSwatchWrapsWith(() => secondCode.getClientRects()[0]);
    assert.strictEqual(valueElement.innerText, 'color-mix(in srgb, #1a73e8, #e91e63)');

    // After ValueEditEvent, EditableContent replaces the default slot with a shadow-DOM text node.
    secondSwatch.dispatchEvent(new Elements.PropertyRenderer.ValueEditEvent('#00897b'));
    const editableShadow = secondSwatch.parentElement?.shadowRoot;
    assert.isOk(editableShadow);
    assert.isNull(editableShadow.querySelector('slot:not([name])'));
    const editedTextNode = Array.from(editableShadow.childNodes)
                               .find(node => node.nodeType === Node.TEXT_NODE && node.textContent === '#00897b');
    assert.isOk(editedTextNode);
    const editedRange = document.createRange();
    editedRange.selectNodeContents(editedTextNode);
    assertSecondSwatchWrapsWith(() => editedRange.getClientRects()[0]);
    assert.lengthOf(secondCode.getClientRects(), 0);
    assert.notInclude(valueElement.innerText, '\u2060');
  });

  it('allows long color function values to wrap without overflowing the row', async () => {
    const stylePropertyTreeElement = getTreeElement('color', 'color(display-p3 0.123456 0.654321 0.987654 / 0.5)');
    const section = stylePropertyTreeElement.section();
    section.propertiesTreeOutline.appendChild(stylePropertyTreeElement);
    section.element.style.width = '200px';
    renderElementIntoDOM(section.element, {includeCommonStyles: true});
    const valueElement = await updateTitle(stylePropertyTreeElement);

    const li = stylePropertyTreeElement.listItemElement;
    li.style.boxSizing = 'border-box';
    li.style.width = '200px';
    const swatch = valueElement.querySelector('devtools-color-swatch');
    assert.isOk(swatch);
    const colorText = swatch.nextElementSibling;
    assert.isOk(colorText);

    const lineRects = colorText.getClientRects();
    assert.isAbove(lineRects.length, 1);
    assert.isAtMost(li.scrollWidth, li.clientWidth);
    const swatchRect = swatch.getBoundingClientRect();
    const firstLine = lineRects[0];
    const swatchMidY = swatchRect.top + swatchRect.height / 2;
    const firstLineMidY = firstLine.top + firstLine.height / 2;
    assert.isBelow(Math.abs(swatchMidY - firstLineMidY), firstLine.height / 2);
  });

  describe('Property editing, undo/redo, value stepping, and URL rendering', () => {
    async function setupEditableTreeElement(name: string, value: string, newProperty = false) {
      const property = addProperty(name, value);
      const section = new Elements.StylePropertiesSection.StylePropertiesSection(
          stylesSidebarPane, matchedStyles, matchedStyles.nodeStyles()[0], 0, null, null, null);
      const treeElement = new Elements.StylePropertyTreeElement.StylePropertyTreeElement({
        stylesContainer: stylesSidebarPane,
        section,
        matchedStyles,
        property,
        isShorthand: false,
        inherited: false,
        overloaded: false,
        newProperty,
      });
      section.propertiesTreeOutline.appendChild(treeElement);
      const style = treeElement.property.ownerStyle;
      const cssText = `${name}: ${value};`;
      treeElement.property.text = cssText;
      style.styleSheetId = '1' as Protocol.DOM.StyleSheetId;
      style.cssText = cssText;
      style.range = new TextUtils.TextRange.TextRange(0, 0, 0, cssText.length);
      treeElement.property.range = new TextUtils.TextRange.TextRange(0, 0, 0, cssText.length);
      if (!('restore' in style.cssModel().cachedMatchedCascadeForNode)) {
        sinon.stub(style.cssModel(), 'cachedMatchedCascadeForNode').resolves(matchedStyles);
      }
      connection.setHandler('CSS.getStyleSheetText', null);
      connection.setSuccessHandler('CSS.getStyleSheetText', () => ({text: cssText}));
      connection.setHandler('DOM.markUndoableState', null);
      connection.setSuccessHandler('DOM.markUndoableState', () => ({}));
      renderElementIntoDOM(section.element, {allowMultipleChildren: true});
      await updateTitle(treeElement);
      return {treeElement, section, style};
    }

    it('restores original value and cancels edit when applying an invalid syntax property edit', async () => {
      const {treeElement} = await setupEditableTreeElement('color', 'red');
      treeElement.startEditingValue();

      const setTextStub = sinon.stub(treeElement.property, 'setText');
      setTextStub.withArgs('color: green;', false, true).resolves(true);
      setTextStub.withArgs('color: ;;;invalid;', true, true).resolves(false);
      setTextStub.withArgs('color: red;', false, true).resolves(true);

      await treeElement.applyStyleText('color: green', false);
      sinon.assert.calledWithExactly(setTextStub, 'color: green;', false, true);

      await treeElement.applyStyleText('color: ;;;invalid', true);

      sinon.assert.calledWithExactly(setTextStub, 'color: red;', false, true);
      assert.strictEqual(treeElement.valueElement?.textContent, 'red');
    });

    it('preserves clean property text without duplicating sourceURL when editing stylesheet with sourceURL',
       async () => {
         const {treeElement, style} = await setupEditableTreeElement('color', 'red');
         style.cssModel().styleSheetAdded({
           styleSheetId: '1' as Protocol.DOM.StyleSheetId,
           frameId: 'frame-1' as Protocol.Page.FrameId,
           sourceURL: 'http://example.com/app.css',
           hasSourceURL: true,
           origin: Protocol.CSS.StyleSheetOrigin.Regular,
           title: '',
           disabled: false,
           isInline: false,
           isMutable: true,
           isConstructed: false,
           startLine: 0,
           startColumn: 0,
           length: 40,
           endLine: 1,
           endColumn: 0,
         });
         connection.setHandler('CSS.getStyleSheetText', null);
         connection.setSuccessHandler('CSS.getStyleSheetText',
                                      () => ({text: 'color: red;\n/*# sourceURL=http://example.com/app.css */'}));

         const setStyleTextsSpy = sinon.stub().callsFake((_params: Protocol.CSS.SetStyleTextsRequest) => ({
                                                           styles: [{
                                                             styleSheetId: '1' as Protocol.DOM.StyleSheetId,
                                                             cssProperties: [{
                                                               name: 'color',
                                                               value: 'blue',
                                                               disabled: false,
                                                               range: {
                                                                 startLine: 0,
                                                                 startColumn: 0,
                                                                 endLine: 0,
                                                                 endColumn: 12,
                                                               },
                                                             }],
                                                             shorthandEntries: [],
                                                             range: {
                                                               startLine: 0,
                                                               startColumn: 0,
                                                               endLine: 0,
                                                               endColumn: 12,
                                                             },
                                                             cssText: 'color: blue;',
                                                           }],
                                                         }));
         connection.setHandler('CSS.setStyleTexts', null);
         connection.setSuccessHandler('CSS.setStyleTexts', setStyleTextsSpy);

         await treeElement.applyStyleText('color: blue', true);

         sinon.assert.calledOnce(setStyleTextsSpy);
         assert.strictEqual(setStyleTextsSpy.firstCall.args[0].edits[0].text, 'color: blue;');
         assert.notInclude(setStyleTextsSpy.firstCall.args[0].edits[0].text, 'sourceURL');
       });

    it('does not push an undoable action to DOMModelUndoStack when cancelling property editing', async () => {
      const {treeElement, style} = await setupEditableTreeElement('color', 'red');
      const undoStack = SDK.DOMModel.DOMModelUndoStack.instance();
      const markUndoableSpy = sinon.spy(style.cssModel().domModel(), 'markUndoableState');
      const undoSpy = sinon.spy();
      connection.setHandler('DOM.undo', null);
      connection.setSuccessHandler('DOM.undo', undoSpy);

      treeElement.startEditingValue();
      assert.exists(treeElement.valueElement);
      treeElement.valueElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));

      sinon.assert.notCalled(markUndoableSpy);
      await undoStack.undo();
      sinon.assert.notCalled(undoSpy);
    });

    it('supports undo and redo via DOMModelUndoStack when changing a property value', async () => {
      const {treeElement} = await setupEditableTreeElement('color', 'red');
      const undoStack = SDK.DOMModel.DOMModelUndoStack.instance();
      const undoSpy = sinon.spy(() => ({}));
      const redoSpy = sinon.spy(() => ({}));
      connection.setHandler('DOM.undo', null);
      connection.setSuccessHandler('DOM.undo', undoSpy);
      connection.setHandler('DOM.redo', null);
      connection.setSuccessHandler('DOM.redo', redoSpy);
      connection.setHandler('CSS.setStyleTexts', null);
      connection.setSuccessHandler('CSS.setStyleTexts', () => ({
                                                          styles: [{
                                                            styleSheetId: '1' as Protocol.DOM.StyleSheetId,
                                                            cssProperties: [{
                                                              name: 'color',
                                                              value: 'green',
                                                              disabled: false,
                                                              range: {
                                                                startLine: 0,
                                                                startColumn: 0,
                                                                endLine: 0,
                                                                endColumn: 13,
                                                              },
                                                            }],
                                                            shorthandEntries: [],
                                                            range: {
                                                              startLine: 0,
                                                              startColumn: 0,
                                                              endLine: 0,
                                                              endColumn: 13,
                                                            },
                                                            cssText: 'color: green;',
                                                          }],
                                                        }));

      await treeElement.applyStyleText('color: green;', true);

      await undoStack.undo();
      sinon.assert.calledOnce(undoSpy);

      await undoStack.redo();
      sinon.assert.calledOnce(redoSpy);
    });

    it('comments out property on toggleDisabled and supports undo and redo', async () => {
      const {treeElement} = await setupEditableTreeElement('color', 'red');
      const undoStack = SDK.DOMModel.DOMModelUndoStack.instance();
      const undoSpy = sinon.spy(() => ({}));
      const redoSpy = sinon.spy(() => ({}));
      connection.setHandler('DOM.undo', null);
      connection.setSuccessHandler('DOM.undo', undoSpy);
      connection.setHandler('DOM.redo', null);
      connection.setSuccessHandler('DOM.redo', redoSpy);

      const setStyleTextsStub = sinon.stub().callsFake((params: Protocol.CSS.SetStyleTextsRequest) => ({
                                                         styles: [{
                                                           styleSheetId: '1' as Protocol.DOM.StyleSheetId,
                                                           cssProperties: [{
                                                             name: 'color',
                                                             value: 'red',
                                                             disabled: true,
                                                             text: params.edits[0].text,
                                                             range: {
                                                               startLine: 0,
                                                               startColumn: 0,
                                                               endLine: 0,
                                                               endColumn: params.edits[0].text.length,
                                                             },
                                                           }],
                                                           shorthandEntries: [],
                                                           range: {
                                                             startLine: 0,
                                                             startColumn: 0,
                                                             endLine: 0,
                                                             endColumn: params.edits[0].text.length,
                                                           },
                                                           cssText: params.edits[0].text,
                                                         }],
                                                       }));
      connection.setHandler('CSS.setStyleTexts', null);
      connection.setSuccessHandler('CSS.setStyleTexts', setStyleTextsStub);

      await treeElement.property.setDisabled(true);
      treeElement.property.ownerStyle.cssModel().domModel().markUndoableState();

      sinon.assert.calledOnce(setStyleTextsStub);
      assert.strictEqual(setStyleTextsStub.firstCall.args[0].edits[0].text, '/* color: red; */');

      await undoStack.undo();
      sinon.assert.calledOnce(undoSpy);

      await undoStack.redo();
      sinon.assert.calledOnce(redoSpy);
    });

    it('increments and decrements numeric values and hex colors via arrow keys', async () => {
      const {treeElement: lengthElement} = await setupEditableTreeElement('margin-top', '10px');
      const applyLengthStub = sinon.stub(lengthElement, 'applyStyleText').resolves();
      lengthElement.startEditingValue();
      assert.exists(lengthElement.valueElement);

      lengthElement.valueElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowUp', bubbles: true}));
      assert.strictEqual(lengthElement.valueElement.textContent, '11px');
      sinon.assert.calledWithExactly(applyLengthStub, 'margin-top: 11px', false);

      lengthElement.valueElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowDown', bubbles: true}));
      assert.strictEqual(lengthElement.valueElement.textContent, '10px');

      const {treeElement: colorElement} = await setupEditableTreeElement('color', '#111');
      const applyColorStub = sinon.stub(colorElement, 'applyStyleText').resolves();
      colorElement.startEditingValue();
      assert.exists(colorElement.valueElement);

      colorElement.valueElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowUp', bubbles: true}));
      assert.strictEqual(colorElement.valueElement.textContent, '#112');
      sinon.assert.calledWithExactly(applyColorStub, 'color: #112', false);
    });

    it('retains the full untruncated property value when editing property name with a long data URL value',
       async () => {
         const longDataUrl = 'url(data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7' +
             'A'.repeat(200) + ')';
         const {treeElement} = await setupEditableTreeElement('background', longDataUrl);
         const applyStyleTextStub = sinon.stub(treeElement, 'applyStyleText').resolves();

         treeElement.startEditingName();
         assert.exists(treeElement.nameElement);
         treeElement.nameElement.textContent = 'background-image';
         treeElement.nameElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));

         sinon.assert.calledOnceWithExactly(applyStyleTextStub, `background-image: ${longDataUrl}`, true);
       });

    it('does not turn color keywords inside url(...) into a color swatch', async () => {
      const treeElement = getTreeElement('background-image', 'url(white.png)');
      await updateTitle(treeElement);

      assert.exists(treeElement.valueElement);
      assert.strictEqual(treeElement.valueElement.textContent, 'url(white.png)');
      assert.isNull(treeElement.valueElement.querySelector('devtools-color-swatch'));
    });

    it('only renders color swatches for colors outside of url(...) in mixed values', async () => {
      // styles-1/edit-value-url-with-color variants.
      const cases: Array<[string, number]> = [
        ['green url(white)', 1],
        ['url( white )', 0],
        ['url(\'white\')', 0],
        ['hsl(0deg 100% 50%) url(white)', 1],
        ['url(white) green', 1],
      ];
      for (const [value, swatchCount] of cases) {
        const treeElement = getTreeElement('background', value);
        await updateTitle(treeElement);
        assert.exists(treeElement.valueElement);
        assert.lengthOf(treeElement.valueElement.querySelectorAll('devtools-color-swatch'), swatchCount, value);
      }
    });

    it('populates the untruncated property value when starting value editing on a property with a long data URL', async () => {
      const longDataUrl =
          'url(data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' +
          'B'.repeat(200) + ')';
      const {treeElement} = await setupEditableTreeElement('background-image', longDataUrl);

      treeElement.startEditingValue();

      assert.strictEqual(treeElement.valueElement?.textContent, longDataUrl);
    });
  });

  describe('Autocompletion swatches, blank properties, commit/cancel, UA overrides, and undo add', () => {
    function createRegularTreeElement(name: string, value: string) {
      const property = addProperty(name, value);
      const section = new Elements.StylePropertiesSection.StylePropertiesSection(
          stylesSidebarPane, matchedStyles, matchedStyles.nodeStyles()[0], 0, null, null, null);
      return new Elements.StylePropertyTreeElement.StylePropertyTreeElement({
        stylesContainer: stylesSidebarPane,
        section,
        matchedStyles,
        property,
        isShorthand: false,
        inherited: false,
        overloaded: false,
        newProperty: false,
      });
    }

    it('provides CSSPropertyPrompt autocomplete suggestions for property names and keyword values', async () => {
      const promptStub = sinon.stub(Elements.StylesSidebarPane.CSSPropertyPrompt.prototype, 'initialize').resolves();

      const nameTreeElement = getTreeElement('color', 'red');
      nameTreeElement.updateTitle();
      nameTreeElement.startEditingName();
      sinon.assert.calledOnce(promptStub);
      const nameCompletions = await promptStub.args[0][0].call(null, '', 'background-', false);
      assert.includeMembers(nameCompletions.map(item => item.text),
                            ['background-color', 'background-image', 'background-size']);

      promptStub.resetHistory();
      const valueTreeElement = getTreeElement('display', 'block');
      valueTreeElement.updateTitle();
      valueTreeElement.startEditingValue();
      sinon.assert.calledOnce(promptStub);
      const valueCompletions = await promptStub.args[0][0].call(null, '', 'fl', false);
      assert.includeMembers(valueCompletions.map(item => item.text), ['flex', 'flow-root', 'inline-flex']);

      const importantCompletions = await promptStub.args[0][0].call(null, '', '!im', false);
      assert.deepEqual(importantCompletions.map(item => item.text), ['!important']);
    });

    it('provides CSSPropertyPrompt autocomplete suggestions for CSS variables with color swatches and value subtitles',
       async () => {
         const promptStub = sinon.stub(Elements.StylesSidebarPane.CSSPropertyPrompt.prototype, 'initialize').resolves();
         const treeElement = getTreeElement('color', 'var(--');
         treeElement.updateTitle();
         treeElement.startEditingValue();

         sinon.assert.calledOnce(promptStub);
         const completions = await promptStub.args[0][0].call(null, 'var(', '--', false);
         const redVar = completions.find(item => item.title === '--a');
         const customPropVar = completions.find(item => item.title === '--prop');

         assert.exists(redVar);
         assert.strictEqual(redVar.text, '--a)');
         assert.exists(redVar.subtitleTemplate);
         const swatchContainer = document.createElement('div');
         render(redVar.subtitleTemplate, swatchContainer);
         const swatchElement = swatchContainer.querySelector('.suggestion-subtitle');
         assert.instanceOf(swatchElement, InlineEditor.ColorSwatch.ColorSwatch);

         assert.exists(customPropVar);
         assert.strictEqual(customPropVar.text, '--prop)');
         assert.exists(customPropVar.subtitleTemplate);
         const subtitleContainer = document.createElement('div');
         render(customPropVar.subtitleTemplate, subtitleContainer);
         const subtitleElement = subtitleContainer.querySelector('.suggestion-subtitle');
         assert.strictEqual(subtitleElement?.textContent, 'customproperty');
       });

    it('adds and commits a new blank property in StylePropertyTreeElement', async () => {
      const existingElement = getTreeElement('color', 'red');
      const section = existingElement.section();
      renderElementIntoDOM(section.element);

      const blankTreeElement = section.addNewBlankProperty();
      const applyStyleTextStub = sinon.stub(blankTreeElement, 'applyStyleText').resolves();

      blankTreeElement.startEditingName();
      assert.exists(blankTreeElement.nameElement);
      blankTreeElement.nameElement.textContent = 'padding: 12px';
      blankTreeElement.nameElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));

      sinon.assert.calledOnceWithExactly(applyStyleTextStub, 'padding: 12px', true);
    });

    it('handles incremental preview followed by cancelling vs committing a property value edit', async () => {
      const treeElement = createRegularTreeElement('color', 'red');
      treeElement.property.text = 'color: red;';
      const section = treeElement.section();
      section.propertiesTreeOutline.appendChild(treeElement);
      renderElementIntoDOM(section.element);
      await updateTitle(treeElement);

      sinon.stub(treeElement.property, 'setText').resolves(true);
      const applySpy = sinon.spy(treeElement, 'applyStyleText');

      treeElement.startEditingValue();
      assert.exists(treeElement.valueElement);
      treeElement.valueElement.textContent = 'green';
      await treeElement.kickFreeFlowStyleEditForTest();
      sinon.assert.calledWith(applySpy, 'color: green', false);

      treeElement.valueElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));
      sinon.assert.calledWith(applySpy, 'color: red;', false);

      applySpy.resetHistory();
      treeElement.startEditingValue();
      treeElement.valueElement.textContent = 'blue';
      treeElement.valueElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
      sinon.assert.calledWith(applySpy, 'color: blue', true);
    });

    it('disables and then re-enables a property when toggling disabled state twice', async () => {
      const treeElement = createRegularTreeElement('color', 'red');
      const section = treeElement.section();
      section.propertiesTreeOutline.appendChild(treeElement);
      const style = treeElement.property.ownerStyle;
      treeElement.property.text = 'color: red;';
      style.styleSheetId = '1' as Protocol.DOM.StyleSheetId;
      style.cssText = 'color: red;';
      style.range = new TextUtils.TextRange.TextRange(0, 0, 0, style.cssText.length);
      treeElement.property.range = new TextUtils.TextRange.TextRange(0, 0, 0, style.cssText.length);
      sinon.stub(style.cssModel(), 'cachedMatchedCascadeForNode').resolves(matchedStyles);
      connection.setHandler('CSS.getStyleSheetText', null);
      connection.setSuccessHandler('CSS.getStyleSheetText', () => ({text: style.cssText || ''}));
      connection.setHandler('DOM.markUndoableState', null);
      connection.setSuccessHandler('DOM.markUndoableState', () => ({}));

      const setStyleTextsStub = sinon.stub().callsFake((params: Protocol.CSS.SetStyleTextsRequest) => {
        const newText = params.edits[0].text;
        const isDisabled = newText.startsWith('/*');
        return {
          styles: [{
            styleSheetId: '1' as Protocol.DOM.StyleSheetId,
            cssProperties: [{
              name: 'color',
              value: 'red',
              disabled: isDisabled,
              text: newText,
              range: {startLine: 0, startColumn: 0, endLine: 0, endColumn: newText.length},
            }],
            shorthandEntries: [],
            range: {startLine: 0, startColumn: 0, endLine: 0, endColumn: newText.length},
            cssText: newText,
          }],
        };
      });
      connection.setHandler('CSS.setStyleTexts', null);
      connection.setSuccessHandler('CSS.setStyleTexts', setStyleTextsStub);

      renderElementIntoDOM(section.element);
      await updateTitle(treeElement);

      await treeElement.property.setDisabled(true);
      sinon.assert.calledOnce(setStyleTextsStub);
      assert.strictEqual(setStyleTextsStub.firstCall.args[0].edits[0].text, '/* color: red; */');

      const disabledPayload = setStyleTextsStub.firstCall.returnValue.styles[0];
      style.rebase(
          new SDK.CSSModel.Edit('1' as Protocol.DOM.StyleSheetId, style.range, '/* color: red; */', disabledPayload));
      treeElement.property = style.allProperties()[0];
      await updateTitle(treeElement);
      assert.isTrue(treeElement.property.disabled);

      setStyleTextsStub.resetHistory();
      await treeElement.property.setDisabled(false);
      sinon.assert.calledOnce(setStyleTextsStub);
      assert.strictEqual(setStyleTextsStub.firstCall.args[0].edits[0].text, 'color: red;');
    });

    it('updates overloaded state on an overridden user-agent property when toggling an author property', async () => {
      renderElementIntoDOM(stylesSidebarPane);
      await stylesSidebarPane.node()?.domModel().cssModel().resumeModel();
      const paneCssModel = stylesSidebarPane.cssModel();
      assert.exists(paneCssModel);
      const matchedStylesForTest = await getMatchedStylesWithStylesheet({
        cssModel: paneCssModel,
        origin: Protocol.CSS.StyleSheetOrigin.Regular,
        styleSheetId: '1' as Protocol.DOM.StyleSheetId,
        node: stylesSidebarPane.node() ?? undefined,
        connection,
        matchedPayload: [
          {
            rule: {
              selectorList: {selectors: [{text: 'div'}], text: 'div'},
              origin: Protocol.CSS.StyleSheetOrigin.UserAgent,
              style: {
                cssProperties: [{name: 'display', value: 'block'}],
                shorthandEntries: [],
              },
            },
            matchingSelectors: [0],
          },
          {
            rule: {
              selectorList: {selectors: [{text: 'div'}], text: 'div'},
              origin: Protocol.CSS.StyleSheetOrigin.Regular,
              styleSheetId: '1' as Protocol.DOM.StyleSheetId,
              style: {
                styleSheetId: '1' as Protocol.DOM.StyleSheetId,
                range: {startLine: 0, startColumn: 0, endLine: 0, endColumn: 14},
                cssProperties: [{
                  name: 'display',
                  value: 'flex',
                  disabled: false,
                  text: 'display: flex;',
                  range: {startLine: 0, startColumn: 0, endLine: 0, endColumn: 14},
                }],
                shorthandEntries: [],
                cssText: 'display: flex;',
              },
            },
            matchingSelectors: [0],
          },
        ],
      });

      sinon.stub(paneCssModel, 'cachedMatchedCascadeForNode').resolves(matchedStylesForTest);
      connection.setHandler('CSS.getComputedStyleForNode', null);
      connection.setSuccessHandler('CSS.getComputedStyleForNode',
                                   () => ({computedStyle: [], extraFields: {isAppearanceBase: false}}));
      connection.setHandler('CSS.getStyleSheetText', null);
      connection.setSuccessHandler('CSS.getStyleSheetText', () => ({text: 'div { display: flex; }'}));
      connection.setHandler('DOM.markUndoableState', null);
      connection.setSuccessHandler('DOM.markUndoableState', () => ({}));
      connection.setHandler('CSS.setStyleTexts', null);
      connection.setSuccessHandler('CSS.setStyleTexts', (params: Protocol.CSS.SetStyleTextsRequest) => {
        const newText = params.edits[0].text;
        const isDisabled = newText.startsWith('/*');
        return {
          styles: [{
            styleSheetId: '1' as Protocol.DOM.StyleSheetId,
            cssProperties: [{
              name: 'display',
              value: 'flex',
              disabled: isDisabled,
              text: newText,
              range: {startLine: 0, startColumn: 0, endLine: 0, endColumn: newText.length},
            }],
            shorthandEntries: [],
            range: {startLine: 0, startColumn: 0, endLine: 0, endColumn: newText.length},
            cssText: newText,
          }],
        };
      });

      const authorSection = new Elements.StylePropertiesSection.StylePropertiesSection(
          stylesSidebarPane, matchedStylesForTest, matchedStylesForTest.nodeStyles()[0], 0, null, null, null);
      const uaSection = new Elements.StylePropertiesSection.StylePropertiesSection(
          stylesSidebarPane, matchedStylesForTest, matchedStylesForTest.nodeStyles()[1], 1, null, null, null);
      sinon.stub(stylesSidebarPane, 'allSections').returns([authorSection, uaSection]);

      const container = document.createElement('div');
      container.append(authorSection.element, uaSection.element);
      renderElementIntoDOM(container, {allowMultipleChildren: true});

      const authorTreeElement = authorSection.propertiesTreeOutline.firstChild() as
          Elements.StylePropertyTreeElement.StylePropertyTreeElement;
      const uaTreeElement =
          uaSection.propertiesTreeOutline.firstChild() as Elements.StylePropertyTreeElement.StylePropertyTreeElement;
      assert.exists(authorTreeElement);
      assert.exists(uaTreeElement);
      assert.isTrue(uaTreeElement.overloaded());
      assert.isTrue(uaTreeElement.listItemElement.classList.contains('overloaded'));

      const disableApplied = new Promise<void>(resolve => {
        sinon.stub(authorTreeElement, 'styleTextAppliedForTest').callsFake(resolve);
      });
      const disableCheckbox = authorTreeElement.listItemElement.querySelector('.enabled-button') as HTMLInputElement;
      assert.exists(disableCheckbox);
      disableCheckbox.click();
      await disableApplied;

      assert.isFalse(uaTreeElement.overloaded());
      assert.isFalse(uaTreeElement.listItemElement.classList.contains('overloaded'));

      const disabledAuthorTreeElement = authorSection.propertiesTreeOutline.firstChild() as
          Elements.StylePropertyTreeElement.StylePropertyTreeElement;
      assert.exists(disabledAuthorTreeElement);
      assert.isTrue(disabledAuthorTreeElement.listItemElement.classList.contains('disabled'));

      (authorTreeElement.styleTextAppliedForTest as sinon.SinonStub).restore();
      const enableApplied = new Promise<void>(resolve => {
        sinon.stub(disabledAuthorTreeElement, 'styleTextAppliedForTest').callsFake(resolve);
      });
      const enableCheckbox =
          disabledAuthorTreeElement.listItemElement.querySelector('.enabled-button') as HTMLInputElement;
      assert.exists(enableCheckbox);
      enableCheckbox.click();
      await enableApplied;

      assert.isTrue(uaTreeElement.overloaded());
      assert.isTrue(uaTreeElement.listItemElement.classList.contains('overloaded'));
    });

    it('applies setStyleText when editing a property in a rule following an unparseable rule', async () => {
      const treeElement = createRegularTreeElement('color', 'red');
      const section = treeElement.section();
      section.propertiesTreeOutline.appendChild(treeElement);
      const style = treeElement.property.ownerStyle;
      style.styleSheetId = '1' as Protocol.DOM.StyleSheetId;
      style.cssText = 'color: red;';
      style.range = new TextUtils.TextRange.TextRange(2, 0, 2, 11);
      treeElement.property.text = 'color: red;';
      treeElement.property.range = new TextUtils.TextRange.TextRange(2, 0, 2, 11);
      sinon.stub(style.cssModel(), 'cachedMatchedCascadeForNode').resolves(matchedStyles);
      connection.setHandler('CSS.getStyleSheetText', null);
      connection.setSuccessHandler('CSS.getStyleSheetText',
                                   () => ({text: '@invalid-rule {\n  ???\n}\ndiv {\ncolor: red;\n}'}));
      connection.setHandler('DOM.markUndoableState', null);
      connection.setSuccessHandler('DOM.markUndoableState', () => ({}));

      const setStyleTextsStub = sinon.stub().callsFake((_params: Protocol.CSS.SetStyleTextsRequest) => ({
                                                         styles: [{
                                                           styleSheetId: '1' as Protocol.DOM.StyleSheetId,
                                                           cssProperties: [{
                                                             name: 'color',
                                                             value: 'green',
                                                             disabled: false,
                                                             range: {
                                                               startLine: 2,
                                                               startColumn: 0,
                                                               endLine: 2,
                                                               endColumn: 13,
                                                             },
                                                           }],
                                                           shorthandEntries: [],
                                                           range: {
                                                             startLine: 2,
                                                             startColumn: 0,
                                                             endLine: 2,
                                                             endColumn: 13,
                                                           },
                                                           cssText: 'color: green;',
                                                         }],
                                                       }));
      connection.setHandler('CSS.setStyleTexts', null);
      connection.setSuccessHandler('CSS.setStyleTexts', setStyleTextsStub);

      renderElementIntoDOM(section.element);
      await updateTitle(treeElement);
      await treeElement.applyStyleText('color: green', true);

      sinon.assert.calledOnce(setStyleTextsStub);
      assert.deepEqual(setStyleTextsStub.firstCall.args[0].edits[0], {
        styleSheetId: '1' as Protocol.DOM.StyleSheetId,
        range: {startLine: 2, startColumn: 0, endLine: 2, endColumn: 11},
        text: 'color: green;',
      });
    });

    it('applies typed text cleanly when committing property value edit before slow completions resolve', async () => {
      let resolveCompletions!: () => void;
      const slowCompletionsPromise = new Promise<void>(resolve => {
        resolveCompletions = resolve;
      });
      let completionsRequested!: () => void;
      const completionsRequestedPromise = new Promise<void>(resolve => {
        completionsRequested = resolve;
      });
      let completionsFinished!: () => void;
      const completionsFinishedPromise = new Promise<void>(resolve => {
        completionsFinished = resolve;
      });

      connection.setHandler('CSS.getComputedStyleForNode', null);
      connection.setSuccessHandler('CSS.getComputedStyleForNode',
                                   () => ({computedStyle: [], extraFields: {isAppearanceBase: false}}));

      const originalInitialize = Elements.StylesSidebarPane.CSSPropertyPrompt.prototype.initialize;
      sinon.stub(Elements.StylesSidebarPane.CSSPropertyPrompt.prototype, 'initialize')
          .callsFake(function(this: Elements.StylesSidebarPane.CSSPropertyPrompt, completions, stopCharacters,
                              usesSuggestionBuilder) {
            const slowAutocompleteProvider = async (expression: string, filter: string, force: boolean) => {
              const result = await completions.call(null, expression, filter, force);
              completionsRequested();
              await slowCompletionsPromise;
              completionsFinished();
              return result;
            };
            originalInitialize.call(this, slowAutocompleteProvider, stopCharacters, usesSuggestionBuilder);
          });

      const treeElement = createRegularTreeElement('display', 'block');
      const section = treeElement.section();
      section.propertiesTreeOutline.appendChild(treeElement);
      const applyStyleTextStub = sinon.stub(treeElement, 'applyStyleText').resolves();
      renderElementIntoDOM(section.element);
      await updateTitle(treeElement);

      treeElement.startEditingValue();
      assert.exists(treeElement.valueElement);
      treeElement.valueElement.textContent = 'inline-block';
      const selection = treeElement.valueElement.getComponentSelection();
      assert.exists(selection);
      const range = document.createRange();
      range.setStart(treeElement.valueElement.firstChild!, treeElement.valueElement.textContent.length);
      range.setEnd(treeElement.valueElement.firstChild!, treeElement.valueElement.textContent.length);
      selection.removeAllRanges();
      selection.addRange(range);
      treeElement.valueElement.dispatchEvent(new InputEvent('input', {data: 'inline-block', bubbles: true}));

      await completionsRequestedPromise;
      applyStyleTextStub.resetHistory();

      treeElement.valueElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
      sinon.assert.calledOnceWithExactly(applyStyleTextStub, 'display: inline-block', true);

      resolveCompletions();
      await completionsFinishedPromise;
      assert.strictEqual(treeElement.valueElement.textContent, 'inline-block');
    });

    it('removes an added property when calling DOMModelUndoStack.instance().undo()', async () => {
      const existingElement = getTreeElement('color', 'red');
      const section = existingElement.section();
      const style = existingElement.property.ownerStyle;
      style.styleSheetId = '1' as Protocol.DOM.StyleSheetId;
      style.cssText = 'color: red;';
      style.range = new TextUtils.TextRange.TextRange(0, 0, 0, style.cssText.length);
      existingElement.property.range = new TextUtils.TextRange.TextRange(0, 0, 0, style.cssText.length);
      sinon.stub(style.cssModel(), 'cachedMatchedCascadeForNode').resolves(matchedStyles);
      connection.setHandler('CSS.getStyleSheetText', null);
      connection.setSuccessHandler('CSS.getStyleSheetText', () => ({text: 'color: red;'}));
      connection.setHandler('DOM.markUndoableState', null);
      connection.setSuccessHandler('DOM.markUndoableState', () => ({}));

      const undoStack = SDK.DOMModel.DOMModelUndoStack.instance();
      const undoSpy = sinon.spy(() => ({}));
      connection.setHandler('DOM.undo', null);
      connection.setSuccessHandler('DOM.undo', undoSpy);
      connection.setHandler('CSS.setStyleTexts', null);
      connection.setSuccessHandler('CSS.setStyleTexts', () => ({
                                                          styles: [{
                                                            styleSheetId: '1' as Protocol.DOM.StyleSheetId,
                                                            cssProperties: [
                                                              {name: 'color', value: 'red'},
                                                              {name: 'margin', value: '10px'},
                                                            ],
                                                            shorthandEntries: [],
                                                            range: {
                                                              startLine: 0,
                                                              startColumn: 0,
                                                              endLine: 0,
                                                              endColumn: 24,
                                                            },
                                                            cssText: 'color: red; margin: 10px;',
                                                          }],
                                                        }));

      renderElementIntoDOM(section.element);
      const blankTreeElement = section.addNewBlankProperty();
      await blankTreeElement.applyStyleText('margin: 10px;', true);

      await undoStack.undo();
      sinon.assert.calledOnce(undoSpy);
    });
  });

  describe('CSSPropertyPrompt completion rules', () => {
    async function completions(propertyName: string, isEditingName: boolean, expression: string, query: string,
                               force = false): Promise<LegacyUI.SuggestBox.Suggestions> {
      connection.setHandler('CSS.getComputedStyleForNode', null);
      connection.setSuccessHandler('CSS.getComputedStyleForNode',
                                   () => ({computedStyle: [], extraFields: {isAppearanceBase: false}}));
      const treeElement = getTreeElement(propertyName, 'initial');
      const initializeStub = sinon.stub(Elements.StylesSidebarPane.CSSPropertyPrompt.prototype, 'initialize');
      new Elements.StylesSidebarPane.CSSPropertyPrompt(treeElement, isEditingName);
      const provider = initializeStub.firstCall.args[0];
      initializeStub.restore();
      return await provider.call(null, expression, query, force);
    }

    function titles(suggestions: LegacyUI.SuggestBox.Suggestions): string[] {
      return suggestions.map(suggestion => suggestion.title || suggestion.text);
    }

    it('only suggests property names for an empty name when completion is forced', async () => {
      assert.notInclude(titles(await completions('color', true, '', '', false)), 'width');
      assert.include(titles(await completions('color', true, '', '', true)), 'width');
      assert.include(titles(await completions('color', true, '', 'w', false)), 'width');
    });

    it('suggests property names that contain the query as a substring', async () => {
      const result = titles(await completions('color', true, '', 'size'));
      assert.includeMembers(result, ['font-size', 'background-size', 'resize']);
      assert.notInclude(result, 'font-align');
    });

    it('suggests all keyword values for an empty value', async () => {
      assert.includeMembers(titles(await completions('color', false, '', '')), ['aliceblue', 'red', 'inherit']);
    });

    it('does not suggest !important for a lone "!" but does for "!i"', async () => {
      // The legacy test typed 'red !' and 'red !i'; the word before the caret is the query.
      assert.notInclude(titles(await completions('color', false, 'red ', '!')), '!important');
      assert.include(titles(await completions('color', false, 'red ', '!i')), '!important');
    });

    it('upper-cases every value suggestion when the query is upper case', async () => {
      const result = titles(await completions('color', false, '', 'R'));
      assert.includeMembers(result, ['RED', 'ROSYBROWN']);
      assert.notInclude(result, 'aliceblue');
      assert.notInclude(result, 'inherit');
      assert.isTrue(result.every(text => text === text.toUpperCase()));
    });

    it('suggests nothing after a closing parenthesis', async () => {
      assert.deepEqual(titles(await completions('color', false, 'saturate(0%)', '')), []);
    });

    it('suggests transform functions for prefixed and unprefixed transform with value presets applied', async () => {
      for (const name of ['-webkit-transform', 'transform']) {
        const result = await completions(name, false, '', 'tr');
        const resultTitles = titles(result);
        assert.includeMembers(resultTitles, ['translate', 'translateY', 'translate3d'], name);
        assert.notInclude(resultTitles, 'initial', name);
        assert.notInclude(resultTitles, 'inherit', name);
      }
      const applied = (await completions('transform', false, '', 'tr')).map(suggestion => suggestion.text);
      assert.includeMembers(applied, ['translate(10px, 10px)', 'translateY(10px)', 'translate3d(10px, 10px, 10px)']);
    });

    it('suggests name:value presets in the property name prompt', async () => {
      assert.include(titles(await completions('color', true, '', 'underli')), 'text-decoration: underline');
      assert.include(titles(await completions('color', true, '', 'display')), 'display: block');
    });

    it('suggests values that contain the query as a substring', async () => {
      const result = titles(await completions('color', false, '', 'blue'));
      assert.includeMembers(result, ['blue', 'darkblue', 'lightblue']);
      assert.notInclude(result, 'darkred');
      assert.notInclude(result, 'yellow');
      assert.notInclude(result, 'initial');
      assert.notInclude(result, 'inherit');
    });

    it('suggests CSS variable names in the property name prompt when forced', async () => {
      assert.includeMembers(titles(await completions('color', true, '', '', true)), ['--a', '--blue']);
    });
  });

  describe('Keyboard navigation and undo against a live CSSModel', () => {
    const liveStyleSheetId = 'live-sheet' as Protocol.DOM.StyleSheetId;
    const matchedStyleSheetId = 'matched-sheet' as Protocol.DOM.StyleSheetId;
    let sheetText: string;
    let matchedSheetText: string;
    let setStyleTextsStub: sinon.SinonStub;
    let markUndoableStateStub: sinon.SinonStub;
    let undoStub: sinon.SinonStub;
    let redoStub: sinon.SinonStub;

    // Builds a CSS.CSSStyle payload for `text` the way the backend would report it for a style that
    // starts at the beginning of the style sheet.
    function stylePayload(text: string, styleSheetId = liveStyleSheetId): Protocol.CSS.CSSStyle {
      const textObject = new TextUtils.Text.Text(text);
      const toRange = (start: number, end: number): Protocol.CSS.SourceRange => {
        const startPosition = textObject.positionFromOffset(start);
        const endPosition = textObject.positionFromOffset(end);
        return {
          startLine: startPosition.lineNumber,
          startColumn: startPosition.columnNumber,
          endLine: endPosition.lineNumber,
          endColumn: endPosition.columnNumber,
        };
      };
      const cssProperties: Protocol.CSS.CSSProperty[] = [];
      for (const match of text.matchAll(/(\/\*\s*)?([-\w]+)\s*:\s*([^;]*?)\s*;(\s*\*\/)?/g)) {
        cssProperties.push({
          name: match[2],
          value: match[3],
          text: match[0],
          disabled: Boolean(match[1]),
          implicit: false,
          range: toRange(match.index, match.index + match[0].length),
        });
      }
      return {
        styleSheetId,
        cssText: text,
        cssProperties,
        shorthandEntries: [],
        range: toRange(0, text.length),
      };
    }

    // The declarations in the given style sheet text, in order, independent of whitespace formatting.
    function declarations(text = sheetText): string[] {
      return stylePayload(text).cssProperties.map(property => property.disabled ?
                                                      `/* ${property.name}: ${property.value}; */` :
                                                      `${property.name}: ${property.value}`);
    }

    async function createLiveSection(cssText: string, {inline = false}: {inline?: boolean} = {}) {
      const liveCSSModel = createTarget({connection}).model(SDK.CSSModel.CSSModel);
      assert.exists(liveCSSModel);
      sheetText = cssText;
      connection.setHandler('CSS.getStyleSheetText', null);
      connection.setSuccessHandler('CSS.getStyleSheetText', () => ({text: sheetText}));
      setStyleTextsStub = sinon.stub().callsFake((params: Protocol.CSS.SetStyleTextsRequest) => {
        const {styleSheetId, text} = params.edits[0];
        if (styleSheetId === matchedStyleSheetId) {
          matchedSheetText = text;
        } else {
          sheetText = text;
        }
        return {styles: [stylePayload(text, styleSheetId)]};
      });
      connection.setHandler('CSS.setStyleTexts', null);
      connection.setSuccessHandler('CSS.setStyleTexts', setStyleTextsStub);
      markUndoableStateStub = sinon.stub().returns({});
      connection.setHandler('DOM.markUndoableState', null);
      connection.setSuccessHandler('DOM.markUndoableState', markUndoableStateStub);
      undoStub = sinon.stub().returns({});
      connection.setHandler('DOM.undo', null);
      connection.setSuccessHandler('DOM.undo', undoStub);
      redoStub = sinon.stub().returns({});
      connection.setHandler('DOM.redo', null);
      connection.setSuccessHandler('DOM.redo', redoStub);
      connection.setHandler('CSS.getComputedStyleForNode', null);
      connection.setSuccessHandler('CSS.getComputedStyleForNode',
                                   () => ({computedStyle: [], extraFields: {isAppearanceBase: false}}));
      SDK.DOMModel.DOMModelUndoStack.instance();

      const origin = Protocol.CSS.StyleSheetOrigin.Regular;
      const style = stylePayload(cssText);
      const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      node.id = 1 as Protocol.DOM.NodeId;
      node.backendNodeId.returns(1 as Protocol.DOM.BackendNodeId);
      node.domModel.returns(liveCSSModel.domModel());
      node.nodeType.returns(Node.ELEMENT_NODE);
      const liveMatchedStyles = await getMatchedStylesWithStylesheet({
        cssModel: liveCSSModel,
        node,
        origin,
        styleSheetId: liveStyleSheetId,
        isMutable: true,
        connection,
        ...(inline ? {inlinePayload: style} : {
          matchedPayload: [{
            rule: {
              selectorList: {selectors: [{text: 'div'}], text: 'div'},
              origin,
              styleSheetId: liveStyleSheetId,
              style,
            },
            matchingSelectors: [0],
          }],
        }),
      });
      const section = new Elements.StylePropertiesSection.StylePropertiesSection(
          stylesSidebarPane, liveMatchedStyles, liveMatchedStyles.nodeStyles()[0], 0, null, null, null);
      // Let the pane re-render the section after a committed edit and rebase it on style sheet edits, as it
      // does when the section is part of the Styles pane.
      sinon.stub(stylesSidebarPane, 'allSections').returns([section]);
      liveCSSModel.addEventListener(SDK.CSSModel.Events.StyleSheetChanged, event => {
        if (event.data.edit) {
          section.styleSheetEdited(event.data.edit);
        }
      });
      const container = document.createElement('div');
      container.appendChild(section.element);
      renderElementIntoDOM(container);
      await LegacyUI.Widget.Widget.allUpdatesComplete;
      return section;
    }

    function addMatchedSection(section: Elements.StylePropertiesSection.StylePropertiesSection,
                               cssText: string): Elements.StylePropertiesSection.StylePropertiesSection {
      const matchedStyles = section.matchedStyles;
      matchedSheetText = cssText;
      const rule = new SDK.CSSRule.CSSStyleRule(matchedStyles.cssModel(), {
        selectorList: {selectors: [{text: 'div'}], text: 'div'},
        origin: Protocol.CSS.StyleSheetOrigin.Regular,
        styleSheetId: matchedStyleSheetId,
        style: stylePayload(cssText, matchedStyleSheetId),
      });
      const matchedSection = new Elements.StylePropertiesSection.StylePropertiesSection(
          stylesSidebarPane, matchedStyles, rule.style, 1, null, null, null);
      stylesSidebarPane.allSections().push(matchedSection);
      matchedStyles.cssModel().addEventListener(SDK.CSSModel.Events.StyleSheetChanged, event => {
        if (event.data.edit) {
          rule.style.rebase(event.data.edit);
        }
      });
      section.element.parentElement?.appendChild(matchedSection.element);
      const resolveProperty = matchedStyles.resolveProperty.bind(matchedStyles);
      sinon.stub(matchedStyles, 'resolveProperty')
          .callsFake((name, ownerStyle) => resolveProperty(name, ownerStyle) ??
                         rule.style.allProperties().findLast(prop => prop.name === name) ?? null);
      return matchedSection;
    }

    function treeElementAt(section: Elements.StylePropertiesSection.StylePropertiesSection,
                           index: number): Elements.StylePropertyTreeElement.StylePropertyTreeElement {
      const treeElement = section.propertiesTreeOutline.rootElement().childAt(index);
      assert.instanceOf(treeElement, Elements.StylePropertyTreeElement.StylePropertyTreeElement);
      return treeElement;
    }

    // Resolves once the next call to the given StylePropertyTreeElement method has completed. Call it before the action
    // that triggers the method. Key-driven commits go through `editingCommitted`, which also moves the editor on.
    async function nextCallCompleted(method: 'applyStyleText'|'editingCommitted'|'toggleDisabled'): Promise<void> {
      const prototype = Elements.StylePropertyTreeElement.StylePropertyTreeElement.prototype as unknown as
          Record<typeof method, () => Promise<void>>;
      const {result} = await spyCall(prototype, method);
      await result;
    }

    function isEditingName(treeElement: Elements.StylePropertyTreeElement.StylePropertyTreeElement): boolean {
      return LegacyUI.UIUtils.isBeingEdited(treeElement.nameElement);
    }

    function isEditingValue(treeElement: Elements.StylePropertyTreeElement.StylePropertyTreeElement): boolean {
      return LegacyUI.UIUtils.isBeingEdited(treeElement.valueElement);
    }

    function pressKey(element: Element|null|undefined, init: KeyboardEventInit): void {
      assert.exists(element);
      element.dispatchEvent(new KeyboardEvent('keydown', {bubbles: true, ...init}));
    }

    function typeCharacter(element: Element|null|undefined, character: string): void {
      assert.exists(element);
      element.dispatchEvent(new KeyboardEvent(
          'keypress', {key: character, charCode: character.charCodeAt(0), bubbles: true, cancelable: true}));
    }

    function setTextWithCaretAtEnd(element: HTMLElement|null|undefined, text: string): void {
      assert.exists(element);
      element.textContent = text;
      const selection = element.getComponentSelection();
      assert.exists(selection);
      const range = document.createRange();
      assert.exists(element.firstChild);
      range.setStart(element.firstChild, text.length);
      range.setEnd(element.firstChild, text.length);
      selection.removeAllRanges();
      selection.addRange(range);
    }

    function selectAllText(element: HTMLElement|null|undefined, text: string): void {
      assert.exists(element);
      element.textContent = text;
      const selection = element.getComponentSelection();
      assert.exists(selection);
      const range = document.createRange();
      assert.exists(element.firstChild);
      range.selectNodeContents(element.firstChild);
      selection.removeAllRanges();
      selection.addRange(range);
    }

    it('commits the name and moves to the value editor when ":" is typed in the name', async () => {
      // styles-3/styles-add-new-rule-colon
      const section = await createLiveSection('color: red; margin: 1px;');
      const color = treeElementAt(section, 0);

      color.startEditingName();
      setTextWithCaretAtEnd(color.nameElement, 'background-color');
      const committed = nextCallCompleted('editingCommitted');
      typeCharacter(color.nameElement, ':');

      await committed;
      sinon.assert.calledOnce(setStyleTextsStub);
      assert.deepEqual(declarations(), ['background-color: red', 'margin: 1px']);
      assert.isFalse(isEditingName(treeElementAt(section, 0)));
      assert.strictEqual(treeElementAt(section, 0).name, 'background-color');
    });

    it('commits the value and moves to the next property name when ";" is typed outside of parentheses', async () => {
      // styles-3/styles-add-new-rule-colon
      const section = await createLiveSection('color: red; margin: 1px;');
      const color = treeElementAt(section, 0);
      color.startEditingValue();

      // A semicolon inside an unterminated function does not commit.
      setTextWithCaretAtEnd(color.valueElement, 'rgb(1, 2');
      typeCharacter(color.valueElement, ';');
      assert.isTrue(isEditingValue(color));
      sinon.assert.notCalled(setStyleTextsStub);

      const applySpy = sinon.spy(color, 'applyStyleText');
      setTextWithCaretAtEnd(color.valueElement, 'blue');
      const committed = nextCallCompleted('editingCommitted');
      typeCharacter(color.valueElement, ';');

      await committed;
      sinon.assert.calledWith(applySpy, 'color: blue', true);
      sinon.assert.calledOnce(setStyleTextsStub);
      assert.deepEqual(declarations(), ['color: blue', 'margin: 1px']);
      assert.strictEqual(treeElementAt(section, 1).name, 'margin');
    });

    it('moves between name, value, next property and the selector with Tab and Shift+Tab', async () => {
      // styles-3/styles-add-new-rule-tab
      const section = await createLiveSection('color: red; margin: 1px;');
      const color = treeElementAt(section, 0);
      const margin = treeElementAt(section, 1);

      color.startEditingName();
      pressKey(color.nameElement, {key: 'Tab'});
      assert.isFalse(isEditingName(color));
      assert.isTrue(isEditingValue(color));

      pressKey(color.valueElement, {key: 'Tab'});
      assert.isFalse(isEditingValue(color));
      assert.isTrue(isEditingName(margin));

      pressKey(margin.nameElement, {key: 'Tab', shiftKey: true});
      assert.isFalse(isEditingName(margin));
      assert.isTrue(isEditingValue(color));

      pressKey(color.valueElement, {key: 'Tab', shiftKey: true});
      assert.isFalse(isEditingValue(color));
      assert.isTrue(isEditingName(color));

      pressKey(color.nameElement, {key: 'Tab', shiftKey: true});
      assert.isFalse(isEditingName(color));
      const selectorElement = section.element.querySelector('.selector');
      assert.isTrue(LegacyUI.UIUtils.isBeingEdited(selectorElement));
      pressKey(selectorElement, {key: 'Escape'});
      assert.isFalse(LegacyUI.UIUtils.isBeingEdited(selectorElement));

      margin.startEditingValue();
      pressKey(margin.valueElement, {key: 'Tab'});
      assert.strictEqual(section.propertiesTreeOutline.rootElement().childCount(), 3);
      const blank = treeElementAt(section, 2);
      assert.strictEqual(blank.property.name, '');
      assert.isTrue(isEditingName(blank));

      // Nothing was changed, so nothing was written to the backend.
      sinon.assert.notCalled(setStyleTextsStub);
    });

    it('opens a blank property editor after committing the last value and loops back on an empty Enter', async () => {
      // styles-3/styles-commit-editing
      const section = await createLiveSection('color: red;', {inline: true});
      const color = treeElementAt(section, 0);

      color.startEditingName();
      pressKey(color.nameElement, {key: 'Enter'});
      assert.isTrue(isEditingValue(color));

      // Preview broken text, then commit.
      assert.exists(color.valueElement);
      color.valueElement.textContent = 'rgb(/*';
      await color.kickFreeFlowStyleEditForTest();
      selectAllText(color.valueElement, 'green');
      const committed = nextCallCompleted('editingCommitted');
      pressKey(color.valueElement, {key: 'Enter'});

      await committed;
      const blank = treeElementAt(section, 1);
      assert.strictEqual(blank.property.name, '');
      assert.isTrue(isEditingName(blank));
      assert.deepEqual(declarations(), ['color: green']);

      const blankCommitted = nextCallCompleted('editingCommitted');
      pressKey(blank.nameElement, {key: 'Enter'});
      await blankCommitted;
      assert.strictEqual(section.propertiesTreeOutline.rootElement().childCount(), 1);
      assert.strictEqual(treeElementAt(section, 0).name, 'color');
      assert.deepEqual(declarations(), ['color: green']);
    });

    it('inserts blank properties at the requested index and supports undo and redo', async () => {
      // styles-3/styles-add-blank-property and styles-4/undo-add-property
      const section = await createLiveSection('font-size: 12px;', {inline: true});

      const first = section.addNewBlankProperty(0);
      first.startEditingName();
      assert.exists(first.nameElement);
      first.nameElement.textContent = 'margin-left';
      pressKey(first.nameElement, {key: 'Enter'});
      assert.isTrue(isEditingValue(first));

      // ArrowUp increments the value of the new property and previews it.
      selectAllText(first.valueElement, '1px');
      const applied = nextCallCompleted('applyStyleText');
      pressKey(first.valueElement, {key: 'ArrowUp'});
      await applied;
      assert.strictEqual(first.valueElement?.textContent, '2px');
      assert.deepEqual(declarations(), ['margin-left: 2px', 'font-size: 12px']);
      const appliedAgain = nextCallCompleted('applyStyleText');
      pressKey(first.valueElement, {key: 'ArrowUp'});
      await appliedAgain;
      assert.deepEqual(declarations(), ['margin-left: 3px', 'font-size: 12px']);

      const committed = nextCallCompleted('editingCommitted');
      pressKey(first.valueElement, {key: 'Enter'});
      await committed;
      assert.deepEqual(declarations(), ['margin-left: 3px', 'font-size: 12px']);
      pressKey(treeElementAt(section, 1).nameElement, {key: 'Escape'});

      const middle = section.addNewBlankProperty(1);
      middle.startEditingName();
      assert.exists(middle.nameElement);
      middle.nameElement.textContent = 'color';
      pressKey(middle.nameElement, {key: 'Enter'});
      selectAllText(middle.valueElement, 'green');
      const middleCommitted = nextCallCompleted('editingCommitted');
      pressKey(middle.valueElement, {key: 'Enter'});
      await middleCommitted;
      assert.deepEqual(declarations(), ['margin-left: 3px', 'color: green', 'font-size: 12px']);
      assert.deepEqual(section.propertiesTreeOutline.rootElement().children().map(
                           child => (child as Elements.StylePropertyTreeElement.StylePropertyTreeElement).name),
                       ['margin-left', 'color', 'font-size']);

      // Previews are minor changes that are coalesced with the commit into one undoable state per insertion.
      sinon.assert.calledTwice(markUndoableStateStub);

      const undoStack = SDK.DOMModel.DOMModelUndoStack.instance();
      await undoStack.undo();
      sinon.assert.calledOnce(undoStub);
      await undoStack.redo();
      sinon.assert.calledOnce(redoStub);
    });

    it('marks an undoable state when toggling a property through its checkbox', async () => {
      // styles/undo-property-toggle
      const section = await createLiveSection('font-weight: bold;', {inline: true});
      const checkbox = treeElementAt(section, 0).listItemElement.querySelector('.enabled-button');
      assert.instanceOf(checkbox, HTMLInputElement);
      assert.isTrue(checkbox.checked);

      const toggled = nextCallCompleted('toggleDisabled');
      checkbox.click();
      await toggled;

      assert.deepEqual(declarations(), ['/* font-weight: bold; */']);
      assert.isTrue(treeElementAt(section, 0).property.disabled);
      const disabledCheckbox = treeElementAt(section, 0).listItemElement.querySelector('.enabled-button');
      assert.instanceOf(disabledCheckbox, HTMLInputElement);
      assert.isFalse(disabledCheckbox.checked);
      sinon.assert.calledOnce(markUndoableStateStub);

      const undoStack = SDK.DOMModel.DOMModelUndoStack.instance();
      await undoStack.undo();
      sinon.assert.calledOnce(undoStub);
      await undoStack.redo();
      sinon.assert.calledOnce(redoStub);
    });

    it('does not add an undoable state when a previewed edit is cancelled', async () => {
      // styles/undo-after-cancelled-editing
      const section = await createLiveSection('');

      const added = section.addNewBlankProperty();
      added.startEditingName();
      assert.exists(added.nameElement);
      added.nameElement.textContent = 'color';
      pressKey(added.nameElement, {key: 'Enter'});
      selectAllText(added.valueElement, 'blue');
      const committed = nextCallCompleted('editingCommitted');
      pressKey(added.valueElement, {key: 'Enter'});
      await committed;
      assert.deepEqual(declarations(), ['color: blue']);
      pressKey(treeElementAt(section, 1).nameElement, {key: 'Escape'});
      assert.strictEqual(section.propertiesTreeOutline.rootElement().childCount(), 1);
      sinon.assert.calledOnce(markUndoableStateStub);

      const color = treeElementAt(section, 0);
      color.startEditingValue();
      assert.exists(color.valueElement);
      color.valueElement.textContent = 'red';
      await color.kickFreeFlowStyleEditForTest();
      assert.deepEqual(declarations(), ['color: red']);

      const applied = nextCallCompleted('applyStyleText');
      pressKey(color.valueElement, {key: 'Escape'});
      await applied;
      assert.deepEqual(declarations(), ['color: blue']);

      sinon.assert.calledOnce(markUndoableStateStub);
      await SDK.DOMModel.DOMModelUndoStack.instance().undo();
      sinon.assert.calledOnce(undoStub);
    });

    it('attaches property-name tooltips when editing a custom property referenced by duplicate declarations',
       async () => {
         Common.Settings.Settings.instance()
             .resolve(SettingsUI.ElementsSettings.showCSSPropertyDocumentationOnHoverSettingDescriptor)
             .set(true);
         const section = await createLiveSection('--x: red; color: blue; color: var(--x); --y: 1px; --y: var(--x);');
         const x = treeElementAt(section, 0);
         x.startEditingValue();
         assert.exists(x.valueElement);
         x.valueElement.textContent = 'green';
         await x.kickFreeFlowStyleEditForTest();
         await LegacyUI.Widget.Widget.allUpdatesComplete;

         const secondColor = treeElementAt(section, 2);
         const secondColorTooltip = secondColor.listItemElement.querySelector('devtools-tooltip');
         assert.exists(secondColorTooltip);
         assert.strictEqual(secondColorTooltip.anchor, secondColor.nameElement);

         const secondY = treeElementAt(section, 4);
         const secondYTooltip = secondY.listItemElement.querySelector('devtools-tooltip');
         assert.exists(secondYTooltip);
         assert.strictEqual(secondYTooltip.anchor, secondY.nameElement);

         const allIds = Array.from(
             section.propertiesTreeOutline.contentElement.querySelectorAll('devtools-tooltip'),
             tooltip => tooltip.id,
         );
         assert.strictEqual(new Set(allIds).size, allIds.length);
       });

    it('assigns unique longhand tooltip ids when expanding duplicate shorthands during a live edit', async () => {
      Common.Settings.Settings.instance()
          .resolve(SettingsUI.ElementsSettings.showCSSPropertyDocumentationOnHoverSettingDescriptor)
          .set(true);
      connection.setHandler('CSS.getLonghandProperties', null);
      connection.setHandler('CSS.getLonghandProperties', (request: Protocol.CSS.GetLonghandPropertiesRequest) => ({
                                                           result: {
                                                             longhandProperties: [
                                                               {name: 'margin-top', value: request.value},
                                                               {name: 'margin-right', value: request.value},
                                                             ],
                                                           },
                                                         }));
      const section = await createLiveSection('--x: 1px; margin: var(--x); margin: var(--x);');
      const x = treeElementAt(section, 0);
      x.startEditingValue();
      assert.exists(x.valueElement);
      x.valueElement.textContent = '2px';
      await x.kickFreeFlowStyleEditForTest();

      const shorthands = [treeElementAt(section, 1), treeElementAt(section, 2)];
      for (const shorthand of shorthands) {
        await shorthand.onpopulate();
        shorthand.expand();
      }
      await LegacyUI.Widget.Widget.allUpdatesComplete;

      for (const shorthand of shorthands) {
        const firstLonghand = shorthand.childAt(0);
        assert.instanceOf(firstLonghand, Elements.StylePropertyTreeElement.StylePropertyTreeElement);
        const tooltip = firstLonghand.listItemElement.querySelector('devtools-tooltip');
        assert.exists(tooltip);
        assert.strictEqual(tooltip.anchor, firstLonghand.nameElement);
      }

      const allIds = Array.from(
          section.propertiesTreeOutline.contentElement.querySelectorAll('devtools-tooltip'),
          tooltip => tooltip.id,
      );
      assert.strictEqual(new Set(allIds).size, allIds.length);
    });

    describe('Change tracking', () => {
      beforeEach(() => {
        sinon.stub(changeTracker, 'isTracking').get(() => true);
      });

      it('tracks adding a new property only when committed', async () => {
        const section = await createLiveSection('font-size: 12px;', {inline: true});
        const first = section.addNewBlankProperty(0);
        first.startEditingName();
        assert.exists(first.nameElement);
        first.nameElement.textContent = 'margin-left';
        pressKey(first.nameElement, {key: 'Enter'});

        selectAllText(first.valueElement, '1px');
        const applied = nextCallCompleted('applyStyleText');
        pressKey(first.valueElement, {key: 'ArrowUp'});
        await applied;
        const appliedAgain = nextCallCompleted('applyStyleText');
        pressKey(first.valueElement, {key: 'ArrowUp'});
        await appliedAgain;

        // Live previews should not be recorded in ChangeTracker.
        sinon.assert.notCalled(changeTracker.trackChange);

        // Commit the edit.
        const committed = nextCallCompleted('editingCommitted');
        pressKey(first.valueElement, {key: 'Enter'});
        await committed;

        sinon.assert.calledOnceWithExactly(
            changeTracker.trackChange,
            'Added style property "margin-left: 3px" to rule "element.style"',
            sinon.match.object,
        );
      });

      it('tracks modifying an existing property value', async () => {
        const section = await createLiveSection('color: red;');
        const color = treeElementAt(section, 0);

        color.startEditingValue();
        assert.exists(color.valueElement);
        color.valueElement.textContent = 'green';
        await color.kickFreeFlowStyleEditForTest();
        sinon.assert.notCalled(changeTracker.trackChange);

        selectAllText(color.valueElement, 'blue');
        const committed = nextCallCompleted('editingCommitted');
        pressKey(color.valueElement, {key: 'Enter'});
        // Pressing enter will commit the edit and create a new blank property.
        await committed;

        sinon.assert.calledOnceWithExactly(
            changeTracker.trackChange,
            'Changed style property "color" from "red" to "blue" in rule "div"',
            sinon.match.object,
        );
      });

      it('tracks renaming an existing property', async () => {
        const section = await createLiveSection('color: red; margin: 1px;');
        const color = treeElementAt(section, 0);

        color.startEditingName();
        setTextWithCaretAtEnd(color.nameElement, 'background-color');
        const committed = nextCallCompleted('editingCommitted');
        typeCharacter(color.nameElement, ':');

        await committed;

        sinon.assert.calledOnceWithExactly(
            changeTracker.trackChange,
            'Changed style property from "color: red" to "background-color: red" in rule "div"',
            sinon.match.object,
        );
      });

      it('tracks removing an existing property when its value is cleared', async () => {
        const section = await createLiveSection('color: red; margin: 1px;');
        const color = treeElementAt(section, 0);

        color.startEditingValue();
        assert.exists(color.valueElement);
        color.valueElement.textContent = '';
        const committed = nextCallCompleted('editingCommitted');
        pressKey(color.valueElement, {key: 'Enter'});

        await committed;

        sinon.assert.calledOnceWithExactly(
            changeTracker.trackChange,
            'Removed style property "color: red" from rule "div"',
            sinon.match.object,
        );
      });

      it('does not track anything when a previewed edit is cancelled with Escape', async () => {
        const section = await createLiveSection('color: blue;');
        const color = treeElementAt(section, 0);

        color.startEditingValue();
        assert.exists(color.valueElement);
        color.valueElement.textContent = 'red';
        await color.kickFreeFlowStyleEditForTest();
        assert.deepEqual(declarations(), ['color: red']);

        const applied = nextCallCompleted('applyStyleText');
        pressKey(color.valueElement, {key: 'Escape'});
        await applied;
        assert.deepEqual(declarations(), ['color: blue']);

        sinon.assert.notCalled(changeTracker.trackChange);
      });

      it('tracks disabling and enabling a property through its checkbox', async () => {
        const section = await createLiveSection('font-weight: bold;', {inline: true});
        const checkbox = treeElementAt(section, 0).listItemElement.querySelector('.enabled-button');
        assert.instanceOf(checkbox, HTMLInputElement);

        const toggled = nextCallCompleted('toggleDisabled');
        checkbox.click();
        await toggled;

        sinon.assert.calledOnceWithExactly(
            changeTracker.trackChange,
            'Disabled style property "font-weight: bold" in rule "element.style"',
            sinon.match.object,
        );
        changeTracker.trackChange.resetHistory();

        const disabledCheckbox = treeElementAt(section, 0).listItemElement.querySelector('.enabled-button');
        assert.instanceOf(disabledCheckbox, HTMLInputElement);

        const toggledBack = nextCallCompleted('toggleDisabled');
        disabledCheckbox.click();
        await toggledBack;

        sinon.assert.calledOnceWithExactly(
            changeTracker.trackChange,
            'Enabled style property "font-weight: bold" in rule "element.style"',
            sinon.match.object,
        );
      });

      it('tracks only net property changes from StyleEditorWidget when the popover closes', async () => {
        const section = await createLiveSection('display: flex; flex-direction: row;', {inline: true});
        const triggerButton =
            treeElementAt(section, 0).listItemElement.querySelector<HTMLElement>('.styles-pane-button');
        assert.exists(triggerButton);
        const shown = spyCall(stylesSidebarPane.swatchPopoverHelper(), 'show');
        triggerButton.click();
        await shown;

        const widget = Elements.StyleEditorWidget.StyleEditorWidget.instance();
        await widget.onPropertySelected(
            new ElementsComponents.StylePropertyEditor.PropertySelectedEvent('flex-direction', 'column'));
        await widget.onPropertySelected(
            new ElementsComponents.StylePropertyEditor.PropertySelectedEvent('flex-direction', 'column-reverse'));
        await widget.onPropertySelected(
            new ElementsComponents.StylePropertyEditor.PropertySelectedEvent('justify-content', 'center'));
        await widget.onPropertyDeselected(
            new ElementsComponents.StylePropertyEditor.PropertyDeselectedEvent('justify-content', 'center'));
        await widget.onPropertySelected(
            new ElementsComponents.StylePropertyEditor.PropertySelectedEvent('align-items', 'stretch'));

        sinon.assert.notCalled(changeTracker.trackChange);

        stylesSidebarPane.swatchPopoverHelper().hide(true);

        sinon.assert.calledTwice(changeTracker.trackChange);
        sinon.assert.calledWithExactly(
            changeTracker.trackChange.firstCall,
            'Changed style property "flex-direction" from "row" to "column-reverse" in rule "element.style"',
            sinon.match.object,
        );
        sinon.assert.calledWithExactly(
            changeTracker.trackChange.secondCall,
            'Added style property "align-items: stretch" to rule "element.style"',
            sinon.match.object,
        );
      });

      it('tracks only net property changes from PositionAreaRenderer when the popover closes', async () => {
        const section = await createLiveSection('position-area: top left; justify-self: end;', {inline: true});
        addMatchedSection(section, 'justify-self: start;');
        const button = treeElementAt(section, 0).valueElement?.querySelector<HTMLElement>('.position-area-swatch-icon');
        assert.exists(button);

        const showSpy = sinon.spy(stylesSidebarPane.swatchPopoverHelper(), 'show');
        button.click();
        sinon.assert.calledOnce(showSpy);
        const editor = showSpy.firstCall.args[0];
        assert.instanceOf(editor, InlineEditor.PositionAreaEditor.PositionAreaEditor);

        const selectArea = async(area: string): Promise<void> => {
          const parsed = InlineEditor.PositionAreaEditor.parsePositionArea(area);
          assert.exists(parsed);
          const applied = nextCallCompleted('applyStyleText');
          editor.dispatchEventToListeners(InlineEditor.PositionAreaEditor.Events.POSITION_AREA_CHANGED, parsed);
          await applied;
          // The value renders again asynchronously. The editor sends the next change to the new renderer only after that.
          await LegacyUI.Widget.Widget.allUpdatesComplete;
        };
        const setAlignment = async(propertyName: string, value?: string): Promise<void> => {
          const applied = nextCallCompleted('applyStyleText');
          editor.dispatchEventToListeners(InlineEditor.PositionAreaEditor.Events.PROPERTY_CHANGED,
                                          {propertyName, value});
          await applied;
          await LegacyUI.Widget.Widget.allUpdatesComplete;
        };

        await selectArea('center');
        await selectArea('bottom right');
        await setAlignment('align-self', 'start');
        await setAlignment('align-self', 'center');
        await setAlignment('justify-self', 'center');
        await setAlignment('justify-self');

        sinon.assert.notCalled(changeTracker.trackChange);

        const trackChangePromise = expectCalled(changeTracker.trackChange, {callCount: 3});
        stylesSidebarPane.swatchPopoverHelper().hide(true);
        await trackChangePromise;

        sinon.assert.calledThrice(changeTracker.trackChange);
        sinon.assert.calledWithExactly(
            changeTracker.trackChange,
            'Changed style property "position-area" from "top left" to "bottom right" in rule "element.style"',
            sinon.match.object,
        );
        sinon.assert.calledWithExactly(
            changeTracker.trackChange,
            'Added style property "align-self: center" to rule "element.style"',
            sinon.match.object,
        );
        sinon.assert.calledWithExactly(
            changeTracker.trackChange,
            'Removed style property "justify-self: end" from rule "element.style"',
            sinon.match.object,
        );
      });

      it('edits and tracks a sibling property that PositionAreaRenderer resolves in another section', async () => {
        const section = await createLiveSection('position-area: top left;', {inline: true});
        const matchedSection = addMatchedSection(section, 'justify-self: start;');
        const button = treeElementAt(section, 0).valueElement?.querySelector<HTMLElement>('.position-area-swatch-icon');
        assert.exists(button);

        const showSpy = sinon.spy(stylesSidebarPane.swatchPopoverHelper(), 'show');
        button.click();
        sinon.assert.calledOnce(showSpy);
        const editor = showSpy.firstCall.args[0];
        assert.instanceOf(editor, InlineEditor.PositionAreaEditor.PositionAreaEditor);

        const applied = nextCallCompleted('applyStyleText');
        editor.dispatchEventToListeners(InlineEditor.PositionAreaEditor.Events.PROPERTY_CHANGED,
                                        {propertyName: 'justify-self', value: 'center'});
        await applied;

        // The sibling property is edited in the section that declares it, not in the active section.
        assert.include(declarations(matchedSheetText), 'justify-self: center');
        assert.deepEqual(declarations(), ['position-area: top left']);
        assert.strictEqual(treeElementAt(matchedSection, 0).property.value, 'center');
        sinon.assert.notCalled(changeTracker.trackChange);

        const trackChangePromise = expectCalled(changeTracker.trackChange);
        stylesSidebarPane.swatchPopoverHelper().hide(true);
        await trackChangePromise;

        sinon.assert.calledOnceWithExactly(
            changeTracker.trackChange,
            'Changed style property "justify-self" from "start" to "center" in rule "div"',
            sinon.match.object,
        );
      });
    });

    describe('StyleEditorWidget popover', () => {
      beforeEach(() => {
        // Give document.body an explicit viewport height so GlassPane does not clamp the popover to the 1-line test container height.
        document.body.style.height = '600px';
      });

      afterEach(() => {
        stylesSidebarPane.swatchPopoverHelper().hide(true);
        document.body.style.height = '';
      });

      it('sizes the flexbox editor without scrollbars on open, after wide edits, and across reopens', async () => {
        const section = await createLiveSection('display: flex;', {inline: true});
        const getTriggerButton = () =>
            treeElementAt(section, 0).listItemElement.querySelector<HTMLElement>('.styles-pane-button');

        const assertPopoverLayout = (step: string) => {
          const glassPaneHost = document.querySelector('[data-devtools-glass-pane]');
          assert.exists(glassPaneHost, `${step}: glass pane host should exist`);
          const glassPaneWidget = glassPaneHost.shadowRoot?.querySelector<HTMLElement>('.widget.swatch-popover');
          assert.exists(glassPaneWidget, `${step}: glass pane .widget.swatch-popover should exist`);
          assert.strictEqual(glassPaneWidget.parentNode, glassPaneHost.shadowRoot);
          assert.isAtMost(
              glassPaneWidget.scrollWidth, glassPaneWidget.clientWidth,
              `${step}: horizontal overflow (${glassPaneWidget.scrollWidth} > ${glassPaneWidget.clientWidth})`);
          assert.isAtMost(
              glassPaneWidget.scrollHeight, glassPaneWidget.clientHeight,
              `${step}: vertical overflow (${glassPaneWidget.scrollHeight} > ${glassPaneWidget.clientHeight})`);

          assert.notStrictEqual(window.getComputedStyle(glassPaneWidget).boxShadow, 'none',
                                `${step}: outer popover should have elevation box-shadow`);
          const styleEditorElement = Elements.StyleEditorWidget.StyleEditorWidget.instance().element;
          assert.strictEqual(window.getComputedStyle(styleEditorElement).boxShadow, 'none',
                             `${step}: StyleEditorWidget element should not have a nested box-shadow`);
          const innerEditorWidget = styleEditorElement.querySelector<HTMLElement>('devtools-widget.flexbox-editor');
          assert.exists(innerEditorWidget, `${step}: inner flexbox-editor widget should exist`);
          assert.strictEqual(window.getComputedStyle(innerEditorWidget).boxShadow, 'none',
                             `${step}: inner flexbox-editor widget should not have a nested box-shadow`);
          assert.strictEqual(window.getComputedStyle(innerEditorWidget).borderRadius, '0px',
                             `${step}: inner flexbox-editor widget should not have a nested border-radius`);

          const container = innerEditorWidget.querySelector<HTMLElement>('.container');
          assert.exists(container, `${step}: editor .container should exist`);
          const outerRect = glassPaneWidget.getBoundingClientRect();
          const containerRect = container.getBoundingClientRect();
          assert.isAbove(containerRect.left - outerRect.left, 0, `${step}: left padding missing`);
          assert.isAbove(containerRect.top - outerRect.top, 0, `${step}: top padding missing`);
          assert.isAbove(outerRect.right - containerRect.right, 0, `${step}: right padding missing`);
          assert.isAbove(outerRect.bottom - containerRect.bottom, 0, `${step}: bottom padding missing`);
        };

        const openButton1 = getTriggerButton();
        assert.exists(openButton1);
        const shown = spyCall(stylesSidebarPane.swatchPopoverHelper(), 'show');
        openButton1.click();
        await shown;
        await LegacyUI.Widget.Widget.allUpdatesComplete;
        assertPopoverLayout('initial open');

        const widget = Elements.StyleEditorWidget.StyleEditorWidget.instance();
        const spaceBetweenButton =
            widget.contentElement.querySelector<HTMLButtonElement>('[title="Add justify-content: space-between"]');
        assert.exists(spaceBetweenButton);
        const updateRequested = spyCall(widget, 'requestUpdate');
        spaceBetweenButton.click();
        await updateRequested;
        await LegacyUI.Widget.Widget.allUpdatesComplete;
        assert.exists(widget.contentElement.querySelector('[title="Remove justify-content: space-between"]'));
        assertPopoverLayout('after justify-content: space-between');

        // Also verify with a proportional font (rather than integer-width Ahem) to catch subpixel width truncation.
        const glassPaneWidget = document.querySelector('[data-devtools-glass-pane]')
                                    ?.shadowRoot?.querySelector<HTMLElement>('.widget.swatch-popover');
        assert.exists(glassPaneWidget);
        glassPaneWidget.style.fontFamily = 'Arial, sans-serif';
        stylesSidebarPane.swatchPopoverHelper().reposition();
        assertPopoverLayout('proportional font after justify-content: space-between');

        const columnReverseButton =
            widget.contentElement.querySelector<HTMLButtonElement>('[title="Add flex-direction: column-reverse"]');
        assert.exists(columnReverseButton);
        const updateRequestedAgain = spyCall(widget, 'requestUpdate');
        columnReverseButton.click();
        await updateRequestedAgain;
        await LegacyUI.Widget.Widget.allUpdatesComplete;
        assert.exists(widget.contentElement.querySelector('[title="Remove flex-direction: column-reverse"]'));
        assertPopoverLayout('after flex-direction: column-reverse');

        // Close #1 and reopen #2 + close #2 to verify GlassPane detaches cleanly without hideOnDetach poisoning.
        stylesSidebarPane.swatchPopoverHelper().hide(true);
        assert.isNull(document.querySelector('[data-devtools-glass-pane]'), 'detached after close #1');

        const openButton2 = getTriggerButton();
        assert.exists(openButton2);
        const reopened = spyCall(stylesSidebarPane.swatchPopoverHelper(), 'show');
        openButton2.click();
        await reopened;
        await LegacyUI.Widget.Widget.allUpdatesComplete;
        assertPopoverLayout('reopen #2');

        stylesSidebarPane.swatchPopoverHelper().hide(true);
        assert.isNull(document.querySelector('[data-devtools-glass-pane]'), 'detached after close #2');
      });

      it('enters style editing mode while open and still refreshes the section on edits', async () => {
        const section = await createLiveSection('display: flex;', {inline: true});
        assert.isFalse(stylesSidebarPane.isEditingStyle);

        const triggerButton =
            treeElementAt(section, 0).listItemElement.querySelector<HTMLElement>('.styles-pane-button');
        assert.exists(triggerButton);
        const shown = spyCall(stylesSidebarPane.swatchPopoverHelper(), 'show');
        triggerButton.click();
        await shown;
        await LegacyUI.Widget.Widget.allUpdatesComplete;

        assert.isTrue(stylesSidebarPane.isEditingStyle);

        const widget = Elements.StyleEditorWidget.StyleEditorWidget.instance();
        const columnButton =
            widget.contentElement.querySelector<HTMLButtonElement>('[title="Add flex-direction: column"]');
        assert.exists(columnButton);
        const updateRequested = spyCall(widget, 'requestUpdate');
        columnButton.click();
        await updateRequested;
        await LegacyUI.Widget.Widget.allUpdatesComplete;
        assert.exists(widget.contentElement.querySelector('[title="Remove flex-direction: column"]'));

        assert.strictEqual(section.propertiesTreeOutline.rootElement().childCount(), 2);
        assert.strictEqual(treeElementAt(section, 1).property.name, 'flex-direction');
        assert.strictEqual(treeElementAt(section, 1).property.value, 'column');

        const updatedTriggerButton =
            treeElementAt(section, 0).listItemElement.querySelector<HTMLElement>('.styles-pane-button');
        assert.exists(updatedTriggerButton);
        updatedTriggerButton.dispatchEvent(new MouseEvent('mousedown', {bubbles: true, cancelable: true}));
        updatedTriggerButton.click();
        assert.isFalse(stylesSidebarPane.swatchPopoverHelper().isShowing());
        assert.isFalse(stylesSidebarPane.isEditingStyle);
      });

      it('preserves the active editor across section context rebinding', async () => {
        const section = await createLiveSection('display: flex;', {inline: true});

        const triggerButton =
            treeElementAt(section, 0).listItemElement.querySelector<HTMLElement>('.styles-pane-button');
        assert.exists(triggerButton);
        const shown = spyCall(stylesSidebarPane.swatchPopoverHelper(), 'show');
        triggerButton.click();
        await shown;
        await LegacyUI.Widget.Widget.allUpdatesComplete;

        const widget = Elements.StyleEditorWidget.StyleEditorWidget.instance();
        assert.exists(widget.contentElement.querySelector('devtools-widget.flexbox-editor'));

        widget.unbindContext();
        widget.bindContext(stylesSidebarPane, section);
        widget.requestUpdate();
        await LegacyUI.Widget.Widget.allUpdatesComplete;

        assert.exists(widget.contentElement.querySelector('devtools-widget.flexbox-editor'));
        assert.exists(widget.contentElement.querySelector('[title="Add flex-direction: column"]'));
      });
    });
  });

  describe('PositionAreaRenderer', () => {
    it('sets the property as active before entering style editing mode when opening the position-area editor',
       async () => {
         const stylePropertyTreeElement = getTreeElement('position-area', 'top left');
         await updateTitle(stylePropertyTreeElement);
         assert.exists(stylePropertyTreeElement.valueElement);

         const setActivePropertySpy = sinon.spy(stylesSidebarPane, 'setActiveProperty');
         const setEditingStyleSpy = sinon.spy(stylesSidebarPane, 'setEditingStyle');
         sinon.stub(stylesSidebarPane.swatchPopoverHelper(), 'show');

         const button = stylePropertyTreeElement.valueElement.querySelector<HTMLElement>('.position-area-swatch-icon');
         assert.exists(button);
         button.click();

         sinon.assert.calledOnceWithExactly(setActivePropertySpy, stylePropertyTreeElement);
         sinon.assert.calledOnceWithExactly(setEditingStyleSpy, true);
         sinon.assert.callOrder(setActivePropertySpy, setEditingStyleSpy);
       });
  });

  describe('GridTemplateRenderer', () => {
    it('line-wraps multi-row grid-template-areas and omits the space after the colon', async () => {
      const stylePropertyTreeElement = getTreeElement('grid-template-areas', '"a a" "b b"');
      stylePropertyTreeElement.treeOutline = new LegacyUI.TreeOutline.TreeOutline();
      const valueElement = await updateTitle(stylePropertyTreeElement);

      const separator = stylePropertyTreeElement.listItemElement.querySelector('.styles-name-value-separator');
      assert.exists(separator);
      assert.strictEqual(separator.textContent, ':');

      const lineBreaks = valueElement.querySelectorAll('br');
      assert.lengthOf(lineBreaks, 2);

      const indent =
          Common.Settings.Settings.instance().resolve(SDK.SDKSettings.textEditorIndentSettingDescriptor).get();
      assert.strictEqual(valueElement.textContent, `${indent.repeat(2)}"a a"${indent.repeat(2)}"b b"`);
    });

    it('keeps single-row grid-template-areas inline with a space after the colon', async () => {
      const stylePropertyTreeElement = getTreeElement('grid-template-areas', '"a a"');
      stylePropertyTreeElement.treeOutline = new LegacyUI.TreeOutline.TreeOutline();
      const valueElement = await updateTitle(stylePropertyTreeElement);

      const separator = stylePropertyTreeElement.listItemElement.querySelector('.styles-name-value-separator');
      assert.exists(separator);
      assert.strictEqual(separator.textContent, ': ');
      assert.lengthOf(valueElement.querySelectorAll('br'), 0);
      assert.strictEqual(valueElement.textContent, '"a a"');
    });
  });
});

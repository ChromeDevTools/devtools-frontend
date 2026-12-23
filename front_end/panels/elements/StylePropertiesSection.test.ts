// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import * as Protocol from '../../generated/protocol.js';
import * as Bindings from '../../models/bindings/bindings.js';
import * as ChangeTracker from '../../models/change_tracker/change_tracker.js';
import * as ComputedStyle from '../../models/computed_style/computed_style.js';
import {assertScreenshot, raf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {createTarget} from '../../testing/EnvironmentHelpers.js';
import {expectCall} from '../../testing/ExpectStubCall.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {getMatchedStylesWithBlankRule, getMatchedStylesWithStylesheet} from '../../testing/StyleHelpers.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';
import {nothing, render} from '../../ui/lit/lit.js';
import * as SettingsUI from '../../ui/settings/settings.js';

import * as ElementsComponents from './components/components.js';
import * as Elements from './elements.js';

describe('StylesPropertySection', () => {
  setupLocaleHooks();
  const env = setupGlobalTestUniverseHooks();
  let computedStyleModel: ComputedStyle.ComputedStyleModel.ComputedStyleModel;
  let connection: MockCDPConnection;
  beforeEach(() => {
    connection = new MockCDPConnection();
    void env.universe.ignoreListManager;
    void env.universe.cssWorkspaceBinding;
    computedStyleModel = new ComputedStyle.ComputedStyleModel.ComputedStyleModel();
  });

  function createChangeTrackingSetup(cssModel: SDK.CSSModel.CSSModel) {
    const changeTracker = sinon.createStubInstance(ChangeTracker.ChangeTracker.ChangeTracker);
    sinon.stub(changeTracker, 'isTracking').get(() => true);
    const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    node.id = 1 as Protocol.DOM.NodeId;
    node.domModel.returns(cssModel.domModel());
    return {changeTracker, node};
  }

  // Stubs the hook that the section calls once a selector edit has been fully committed.
  function stubSelectorCommitted(section: Elements.StylePropertiesSection.StylePropertiesSection) {
    return sinon.stub(section as unknown as {editingSelectorCommittedForTest(): void},
                      'editingSelectorCommittedForTest');
  }

  it('contains specificity information', async () => {
    const specificity = {
      a: 0,
      b: 1,
      c: 0,
      components: [{text: '.child', a: 0, b: 1, c: 0}],
    };
    const matchedStyles = await getMatchedStylesWithBlankRule(
        {cssModel: new SDK.CSSModel.CSSModel(createTarget({connection})), connection});
    const section = new Elements.StylePropertiesSection.StylePropertiesSection(
        new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel), matchedStyles,
        matchedStyles.nodeStyles()[0], 0, new Map(), new Map(), null);
    section.renderSelectors([{text: '.child', specificity}], [true]);
    const selectorElement = section.element.querySelector('.selector');
    assert.strictEqual(selectorElement?.textContent, '.child');
    const tooltip = section.element?.querySelector('devtools-tooltip');
    assert.exists(tooltip);
    assert.isTrue(tooltip.classList.contains('styles-specificity-tooltip'));
    const details = tooltip.querySelector('details');
    assert.exists(details);
    const summary = details.querySelector('summary');
    assert.exists(summary);
    assert.include(summary.textContent ?? '', 'Specificity: (0,1,0)');
    assert.include(tooltip.textContent ?? '', '(b) Class-like: .child');
  });

  it('renders selectors correctly', async () => {
    const matchedStyles = await getMatchedStylesWithBlankRule(
        {cssModel: new SDK.CSSModel.CSSModel(createTarget({connection})), connection});
    const section = new Elements.StylePropertiesSection.StylePropertiesSection(
        new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel), matchedStyles,
        matchedStyles.nodeStyles()[0], 0, new Map(), new Map(), null);
    section.renderSelectors(
        [{text: '.child', specificity: {a: 0, b: 2, c: 0}}, {text: '.item', specificity: {a: 0, b: 2, c: 0}}], [true]);
    const selectorElement = section.element.querySelector('.selector');
    assert.deepEqual(selectorElement?.textContent, '.child, .item');
    section.renderSelectors(
        [{text: '.child', specificity: {a: 0, b: 2, c: 0}}, {text: '& .item', specificity: {a: 0, b: 2, c: 0}}],
        [true]);
    assert.deepEqual(selectorElement?.textContent, '.child, & .item');
    section.renderSelectors(
        [{text: '&.child', specificity: {a: 0, b: 2, c: 0}}, {text: '& .item', specificity: {a: 0, b: 2, c: 0}}],
        [true]);
    assert.deepEqual(selectorElement?.textContent, '&.child, & .item');
  });

  it('displays the proper sourceURL origin for constructed stylesheets', async () => {
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel);
    assert.exists(cssModel);
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const range = {startLine: 0, endLine: 1, startColumn: 0, endColumn: 0};
    const header =
        {sourceURL: 'constructed.css', isMutable: true, isConstructed: true, hasSourceURL: true, length: 1, ...range};
    const matchedPayload: Protocol.CSS.RuleMatch[] = [{
      rule: {
        selectorList: {selectors: [{text: 'div'}], text: 'div'},
        origin,
        styleSheetId,
        style: {cssProperties: [{name: 'color', value: 'red'}], shorthandEntries: [], range},
      },
      matchingSelectors: [0],
    }];
    const matchedStyles =
        await getMatchedStylesWithStylesheet({cssModel, origin, styleSheetId, ...header, matchedPayload, connection});

    const rule = matchedStyles.nodeStyles()[0].parentRule;
    const linkifier = sinon.createStubInstance(Components.Linkifier.Linkifier);
    const originNode =
        Elements.StylePropertiesSection.StylePropertiesSection.createRuleOriginNode(matchedStyles, linkifier, rule);
    const div = document.createElement('div');
    render(originNode, div);
    assert.strictEqual(div.textContent, '<style>');
    sinon.assert.calledOnce(linkifier.linkifyCSSLocation);
    assert.strictEqual(linkifier.linkifyCSSLocation.args[0][0].styleSheetId, styleSheetId);
    assert.strictEqual(linkifier.linkifyCSSLocation.args[0][0].url, 'constructed.css');
  });

  it('displays the proper sourceURL for matched styles with spaces in URL', async () => {
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel);
    assert.exists(cssModel);
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const range = {startLine: 0, endLine: 1, startColumn: 0, endColumn: 0};
    const header = {
      sourceURL: 'file:///drive/path%20with%20spaces/style.css',
      isMutable: true,
      hasSourceURL: true,
      length: 1,
      ...range,
    };
    const matchedPayload: Protocol.CSS.RuleMatch[] = [{
      rule: {
        selectorList: {selectors: [{text: 'div'}], text: 'div'},
        origin,
        styleSheetId,
        style: {cssProperties: [{name: 'color', value: 'red'}], shorthandEntries: [], range},
      },
      matchingSelectors: [0],
    }];
    const matchedStyles =
        await getMatchedStylesWithStylesheet({cssModel, origin, styleSheetId, ...header, matchedPayload, connection});

    const rule = matchedStyles.nodeStyles()[0].parentRule;
    const linkifier = sinon.createStubInstance(Components.Linkifier.Linkifier);
    Elements.StylePropertiesSection.StylePropertiesSection.createRuleOriginNode(matchedStyles, linkifier, rule);

    sinon.assert.calledOnce(linkifier.linkifyCSSLocation);
    assert.strictEqual(linkifier.linkifyCSSLocation.args[0][0].styleSheetId, styleSheetId);
    assert.strictEqual(linkifier.linkifyCSSLocation.args[0][0].url, 'file:///drive/path%20with%20spaces/style.css');
  });

  it('displays the proper sourceMappingURL origin for constructed stylesheets', async () => {
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel);
    assert.exists(cssModel);
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const range = {startLine: 0, endLine: 1, startColumn: 0, endColumn: 0};
    const header: Partial<Protocol.CSS.CSSStyleSheetHeader> = {
      sourceMapURL: 'http://example.com/constructed.css.map',
      isMutable: true,
      isConstructed: true,
      length: 1,
      ...range,
    };
    const matchedPayload: Protocol.CSS.RuleMatch[] = [{
      rule: {
        selectorList: {selectors: [{text: 'div'}], text: 'div'},
        origin,
        styleSheetId,
        style: {cssProperties: [{name: 'color', value: 'red'}], shorthandEntries: [], range},
      },
      matchingSelectors: [0],
    }];

    sinon.stub(SDK.PageResourceLoader.PageResourceLoader.instance(), 'loadResource').callsFake(url => Promise.resolve({
      content: url === header.sourceMapURL ? '{"sources": []}' : '',
    }));
    const matchedStyles =
        await getMatchedStylesWithStylesheet({cssModel, origin, styleSheetId, ...header, matchedPayload, connection});

    const styleSheetHeader = cssModel.styleSheetHeaderForId(styleSheetId);
    assert.exists(styleSheetHeader);
    const sourceMap = await cssModel.sourceMapManager().sourceMapForClientPromise(styleSheetHeader);
    assert.exists(sourceMap);

    const rule = matchedStyles.nodeStyles()[0].parentRule;
    const linkifier = sinon.createStubInstance(Components.Linkifier.Linkifier);
    const originNode =
        Elements.StylePropertiesSection.StylePropertiesSection.createRuleOriginNode(matchedStyles, linkifier, rule);
    const div = document.createElement('div');
    render(originNode, div);
    assert.strictEqual(div.textContent, 'constructed stylesheet');
    sinon.assert.calledOnce(linkifier.linkifyCSSLocation);
    // Since we already asserted that a sourcemap exists for our header, it's sufficient to check that
    // linkifyCSSLocation has been called. Verifying that linkifyCSSLocation applies source mapping is out of scope
    // for this unit under test.
    assert.strictEqual(linkifier.linkifyCSSLocation.args[0][0].styleSheetId, styleSheetId);
    assert.strictEqual(linkifier.linkifyCSSLocation.args[0][0].url, '');
  });

  it('properly renders ancestor rules', async () => {
    Common.Settings.Settings.instance().resolve(SDK.SDKSettings.textEditorIndentSettingDescriptor).set('  ');
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel);
    assert.exists(cssModel);
    const stylesSidebarPane = new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel);
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const range = {startLine: 0, startColumn: 0, endLine: 0, endColumn: 6};
    {
      const matchedPayload: Protocol.CSS.RuleMatch[] = [{
        rule: {
          nestingSelectors: ['body', '& ul', 'div'],
          ruleTypes: [
            Protocol.CSS.CSSRuleType.StyleRule,
            Protocol.CSS.CSSRuleType.StyleRule,
            Protocol.CSS.CSSRuleType.StyleRule,
          ],
          selectorList: {selectors: [{text: 'div'}], text: 'div'},
          origin,
          style: {cssProperties: [{name: 'color', value: 'red'}], shorthandEntries: []},
        },
        matchingSelectors: [0],
      }];
      const matchedStyles =
          await getMatchedStylesWithStylesheet({cssModel, origin, styleSheetId, ...range, matchedPayload, connection});
      const declaration = matchedStyles.nodeStyles()[0];
      assert.exists(declaration);
      const section = new Elements.StylePropertiesSection.StylePropertiesSection(
          stylesSidebarPane, matchedStyles, declaration, 0, null, null, null);
      assert.strictEqual(section.element.textContent, 'div {  & ul {    body {      div {      }    }  }}');
    }

    {
      const matchedPayload: Protocol.CSS.RuleMatch[] = [{
        rule: {
          nestingSelectors: ['body', 'div'],
          ruleTypes: [
            Protocol.CSS.CSSRuleType.StyleRule,
            Protocol.CSS.CSSRuleType.StyleRule,
          ],
          selectorList: {selectors: [], text: ''},
          origin,
          style: {cssProperties: [{name: 'color', value: 'red'}], shorthandEntries: []},
        },
        matchingSelectors: [0],
      }];
      const matchedStyles =
          await getMatchedStylesWithStylesheet({cssModel, origin, styleSheetId, ...range, matchedPayload, connection});
      const declaration = matchedStyles.nodeStyles()[0];
      assert.exists(declaration);
      const section = new Elements.StylePropertiesSection.StylePropertiesSection(
          stylesSidebarPane, matchedStyles, declaration, 0, null, null, null);
      assert.strictEqual(section.element.textContent, 'div {  body {    }}');
    }
  });

  it('updates property rule property names', async () => {
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel);
    assert.exists(cssModel);
    const {changeTracker, node} = createChangeTrackingSetup(cssModel);
    const stylesSidebarPane = new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel, changeTracker);
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const range = {startLine: 0, startColumn: 0, endLine: 0, endColumn: 6};
    const propertyName: Protocol.CSS.Value = {text: '--prop', range};
    const propertyRuleStyle: Protocol.CSS.CSSStyle = {
      cssProperties: [
        {name: 'inherits', value: 'false'},
        {name: 'initial-value', value: 'red'},
        {name: 'syntax', value: '"<color>"'},
      ],
      shorthandEntries: [],
    };

    const propertyRules: Protocol.CSS.CSSPropertyRule[] = [{
      propertyName,
      origin,
      style: propertyRuleStyle,
      styleSheetId,
    }];
    const matchedPayload: Protocol.CSS.RuleMatch[] = [{
      rule: {
        selectorList: {selectors: [{text: 'div'}], text: 'div'},
        origin,
        style: {cssProperties: [{name: propertyName.text, value: 'red'}], shorthandEntries: []},
      },
      matchingSelectors: [0],
    }];

    const matchedStyles = await getMatchedStylesWithStylesheet(
        {cssModel, node, origin, styleSheetId, ...range, propertyRules, matchedPayload, connection});

    function assertIsPropertyRule(rule: SDK.CSSRule.CSSRule|null): asserts rule is SDK.CSSRule.CSSPropertyRule {
      assert.instanceOf(rule, SDK.CSSRule.CSSPropertyRule);
    }
    const declaration = matchedStyles.getRegisteredProperty(propertyName.text)?.style();
    assert.exists(declaration);
    const rule = declaration.parentRule;
    assertIsPropertyRule(rule);
    const section = new Elements.StylePropertiesSection.RegisteredPropertiesSection(
        stylesSidebarPane, matchedStyles, declaration, 0, propertyName.text, /* expandedByDefault=*/ true);

    const forceUpdateSpy = sinon.spy(stylesSidebarPane, 'forceUpdate');
    const setNameSpy = sinon.stub(cssModel, 'setPropertyRulePropertyName');
    setNameSpy.returns(Promise.resolve(true));
    await section.setHeaderText(rule, propertyName.text);

    assert.isTrue(forceUpdateSpy.calledAfter(setNameSpy));
    sinon.assert.calledOnceWithExactly(
        setNameSpy, styleSheetId,
        sinon.match(
            (r: TextUtils.TextRange.TextRange) => r.startLine === range.startLine &&
                r.startColumn === range.startColumn && r.endLine === range.endLine && r.endColumn === range.endColumn),
        propertyName.text);
    sinon.assert.notCalled(changeTracker.trackChange);

    await section.setHeaderText(rule, '--new-prop');
    sinon.assert.calledOnceWithExactly(
        changeTracker.trackChange,
        'Changed @property rule name from "--prop" to "--new-prop"',
        sinon.match.object,
    );
  });

  it('renders braces correctly with a non-style-rule section', async () => {
    Common.Settings.Settings.instance().resolve(SDK.SDKSettings.textEditorIndentSettingDescriptor).set('  ');
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel);
    assert.exists(cssModel);
    const stylesSidebarPane = new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel);
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const range = {startLine: 0, startColumn: 0, endLine: 0, endColumn: 6};
    const fontPaletteValuesRule = {
      styleSheetId,
      origin,
      style: {
        range,
        cssProperties: [],
        shorthandEntries: [],
      },
      name: {
        range,
        text: '--palette-name',
      },
      type: Protocol.CSS.CSSAtRuleType.FontPaletteValues,
    };
    const matchedStyles = await getMatchedStylesWithStylesheet(
        {cssModel, origin, styleSheetId, ...range, atRules: [fontPaletteValuesRule], connection});
    const declaration = matchedStyles.atRules()[0]?.style;
    assert.exists(declaration);
    const section =
        new Elements.StylePropertiesSection.AtRuleSection(stylesSidebarPane, matchedStyles, declaration, 0, true);
    assert.strictEqual(section.element.textContent, '@font-palette-values --palette-name {}');
  });

  it('renders active and inactive position-try rule sections correctly', async () => {
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel);
    assert.exists(cssModel);
    const stylesSidebarPane = new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel);
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const range = {startLine: 0, startColumn: 0, endLine: 0, endColumn: 6};
    const positionTryRules = [
      {
        styleSheetId,
        origin,
        name: {
          text: '--try-1',
        },
        style: {
          range,
          cssProperties: [],
          shorthandEntries: [],
        },
        active: true,
      },
      {
        styleSheetId,
        origin,
        name: {
          text: '--try-2',
        },
        style: {
          range,
          cssProperties: [],
          shorthandEntries: [],
        },
        active: false,
      },
    ];
    const matchedStyles =
        await getMatchedStylesWithStylesheet({cssModel, origin, styleSheetId, ...range, positionTryRules, connection});
    const declaration1 = matchedStyles.positionTryRules()[0].style;
    const declaration2 = matchedStyles.positionTryRules()[1].style;
    assert.exists(declaration1);
    assert.exists(declaration2);
    const section1 = new Elements.StylePropertiesSection.PositionTryRuleSection(
        stylesSidebarPane, matchedStyles, declaration1, 0, positionTryRules[0].active);
    const section2 = new Elements.StylePropertiesSection.PositionTryRuleSection(
        stylesSidebarPane, matchedStyles, declaration1, 1, positionTryRules[1].active);
    assert.isFalse(section1.propertiesTreeOutline.element.classList.contains('no-affect'));
    assert.isTrue(section2.propertiesTreeOutline.element.classList.contains('no-affect'));
  });

  describe('activeAiSuggestion', () => {
    let section: Elements.StylePropertiesSection.StylePropertiesSection;
    let cssProperty: SDK.CSSProperty.CSSProperty;
    const sourceTreeElement = sinon.createStubInstance(Elements.StylePropertyTreeElement.StylePropertyTreeElement);

    beforeEach(async () => {
      const matchedStyles = await getMatchedStylesWithBlankRule(
          {cssModel: new SDK.CSSModel.CSSModel(createTarget({connection})), connection});
      section = new Elements.StylePropertiesSection.StylePropertiesSection(
          new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel), matchedStyles,
          matchedStyles.nodeStyles()[0], 0, new Map(), new Map(), null);
      cssProperty = new SDK.CSSProperty.CSSProperty(section.styleInternal, 0, '', '', true, false, true, false);
      sourceTreeElement.property = cssProperty;
      sinon.stub(section, 'closestPropertyForEditing').returns(sourceTreeElement);
    });

    it('setting activeAiSuggestion triggers rendering', async () => {
      const renderActiveAiSuggestionSpy = sinon.spy(sourceTreeElement, 'renderActiveAiSuggestion');
      const activeAiSuggestion = {
        text: 'background-color: white; color: red; font-size: 10px;',
        properties: [
          {name: 'background-color', value: 'white'},
          {name: 'color', value: 'red'},
          {name: 'font-size', value: '10px'},
        ],
        cssProperty,
        cursorPosition: 0,
      };

      section.activeAiSuggestion = activeAiSuggestion;

      sinon.assert.calledOnce(renderActiveAiSuggestionSpy);
      assert.deepEqual(renderActiveAiSuggestionSpy.firstCall.args[0], activeAiSuggestion.properties[0]);
      const ghostElements = section.propertiesTreeOutline.rootElement().children().filter(
          e => e instanceof Elements.StylePropertyTreeElement.GhostStylePropertyTreeElement);
      assert.lengthOf(ghostElements, 2);
      assert.strictEqual(ghostElements[0].property.name, 'color');
      assert.strictEqual(ghostElements[0].property.value, 'red');
      assert.strictEqual(ghostElements[1].property.name, 'font-size');
      assert.strictEqual(ghostElements[1].property.value, '10px');
    });

    it('clearing activeAiSuggestion triggers cleanup', async () => {
      const renderActiveAiSuggestionSpy = sinon.spy(sourceTreeElement, 'renderActiveAiSuggestion');
      const clearActiveAiSuggestionSpy = sinon.spy(sourceTreeElement, 'clearActiveAiSuggestion');
      const rootElement = section.propertiesTreeOutline.rootElement();
      const activeAiSuggestion = {
        text: 'color: red; font-size: 10px;',
        properties: [{name: 'color', value: 'red'}, {name: 'font-size', value: '10px'}],
        cssProperty,
        cursorPosition: 0,
      };

      section.activeAiSuggestion = activeAiSuggestion;

      sinon.assert.calledOnce(renderActiveAiSuggestionSpy);
      assert.deepEqual(renderActiveAiSuggestionSpy.firstCall.args[0], activeAiSuggestion.properties[0]);
      let ghostElements = rootElement.children().filter(
          e => e instanceof Elements.StylePropertyTreeElement.GhostStylePropertyTreeElement);
      assert.lengthOf(ghostElements, 1);

      section.activeAiSuggestion = undefined;

      sinon.assert.calledOnce(clearActiveAiSuggestionSpy);
      ghostElements = rootElement.children().filter(
          e => e instanceof Elements.StylePropertyTreeElement.GhostStylePropertyTreeElement);
      assert.lengthOf(ghostElements, 0);
    });

    it('commitActiveAiSuggestion calls commitAiSuggestion with correct text', async () => {
      const renderActiveAiSuggestionSpy = sinon.spy(sourceTreeElement, 'renderActiveAiSuggestion');
      const commitAiSuggestionStub = sinon.stub(sourceTreeElement, 'commitAiSuggestion').resolves();
      const rootElement = section.propertiesTreeOutline.rootElement();
      const activeAiSuggestion = {
        text: 'background-color: white; color: red; font-size: 10px;',
        properties: [
          {name: 'background-color', value: 'white'},
          {name: 'color', value: 'red'},
          {name: 'font-size', value: '10px'},
        ],
        cssProperty,
        cursorPosition: 0,
      };

      section.activeAiSuggestion = activeAiSuggestion;

      sinon.assert.calledOnce(renderActiveAiSuggestionSpy);
      assert.deepEqual(renderActiveAiSuggestionSpy.firstCall.args[0], activeAiSuggestion.properties[0]);
      const ghostElements = rootElement.children().filter(
          e => e instanceof Elements.StylePropertyTreeElement.GhostStylePropertyTreeElement);
      assert.lengthOf(ghostElements, 2);

      await section.commitActiveAiSuggestion();

      sinon.assert.calledOnceWithExactly(
          commitAiSuggestionStub, 'background-color: white; color: red; font-size: 10px;');
    });
    it('looks like unit test http/tests/devtools/elements/styles-1/commit-selector.js', async () => {
      const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel) as SDK.CSSModel.CSSModel;

      const origin = Protocol.CSS.StyleSheetOrigin.Regular;
      const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
      const range = {startLine: 0, endLine: 1, startColumn: 0, endColumn: 0};
      const header: Partial<Protocol.CSS.CSSStyleSheetHeader> = {
        sourceMapURL: '',
        isMutable: true,
        isConstructed: false,
        length: 1,
        ...range,
      };

      const matchedPayload: Protocol.CSS.RuleMatch[] = [{
        rule: {
          selectorList: {selectors: [{text: '#inspected', range}], text: '#inspected'},
          origin,
          styleSheetId,
          style: {cssProperties: [{name: 'color', value: 'red'}], shorthandEntries: [], range},
        },
        matchingSelectors: [0],
      }];

      const matchedStyles =
          await getMatchedStylesWithStylesheet({cssModel, origin, styleSheetId, ...header, matchedPayload, connection});
      const declaration = matchedStyles.nodeStyles()[0];

      const setSelectorSpy = sinon.spy(cssModel, 'setSelectorText');

      const section = new Elements.StylePropertiesSection.StylePropertiesSection(
          new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel), matchedStyles, declaration, 0,
          new Map(), new Map(), null);

      const selectorElement = section.element.querySelector('.selector') as HTMLElement;

      let commitHandler: (element: Element, newText: string, oldText: string, context: unknown,
                          moveDirection: string) => void;
      const startEditingStub =
          sinon.stub(UI.InplaceEditor.InplaceEditor, 'startEditing').callsFake((element, config) => {
            commitHandler = config.commitHandler as typeof commitHandler;
            return {cancel: () => {}, commit: () => {}};
          });

      const selectorCommittedStub = stubSelectorCommitted(section);

      section.startEditingSelector();
      sinon.assert.calledOnce(startEditingStub);

      let selectorCommitted = expectCall(selectorCommittedStub);
      commitHandler!(selectorElement, 'hr, #inspected', '#inspected', undefined, 'forward');

      await selectorCommitted;
      sinon.assert.calledOnce(setSelectorSpy);
      assert.strictEqual(setSelectorSpy.firstCall.args[2], 'hr, #inspected');

      section.startEditingSelector();
      selectorCommitted = expectCall(selectorCommittedStub, {callCount: 2});
      commitHandler!(selectorElement, '#inspectedChanged', 'hr, #inspected', undefined, 'forward');

      await selectorCommitted;
      sinon.assert.calledTwice(setSelectorSpy);
      assert.strictEqual(setSelectorSpy.secondCall.args[2], '#inspectedChanged');
    });

    it('marks matching selectors properly after rule creation and selector change', async () => {
      const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel) as SDK.CSSModel.CSSModel;

      const origin = Protocol.CSS.StyleSheetOrigin.Regular;
      const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
      const range = {startLine: 0, endLine: 1, startColumn: 0, endColumn: 0};
      const header: Partial<Protocol.CSS.CSSStyleSheetHeader> = {
        sourceMapURL: '',
        isMutable: true,
        isConstructed: false,
        length: 1,
        ...range,
      };

      const initialSelectors = [
        {text: 'foo', range},
        {text: '#inspected', range},
        {text: '.bar', range},
        {text: '#inspected', range},
      ];

      const matchedPayload: Protocol.CSS.RuleMatch[] = [{
        rule: {
          selectorList: {selectors: initialSelectors, text: 'foo, #inspected, .bar, #inspected'},
          origin,
          styleSheetId,
          style: {cssProperties: [{name: 'color', value: 'red'}], shorthandEntries: [], range},
        },
        matchingSelectors: [1, 3],
      }];

      const matchedStyles =
          await getMatchedStylesWithStylesheet({cssModel, origin, styleSheetId, ...header, matchedPayload, connection});
      const declaration = matchedStyles.nodeStyles()[0];

      const section = new Elements.StylePropertiesSection.StylePropertiesSection(
          new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel), matchedStyles, declaration, 0,
          new Map(), new Map(), null);

      const selectorElement = section.element.querySelector('.selector') as HTMLElement;
      assert.exists(selectorElement);

      let simpleSelectors = selectorElement.querySelectorAll('.simple-selector');
      assert.lengthOf(simpleSelectors, 4);
      assert.strictEqual(simpleSelectors[0].textContent, 'foo');
      assert.isFalse(simpleSelectors[0].classList.contains('selector-matches'));
      assert.strictEqual(simpleSelectors[1].textContent, '#inspected');
      assert.isTrue(simpleSelectors[1].classList.contains('selector-matches'));
      assert.strictEqual(simpleSelectors[2].textContent, '.bar');
      assert.isFalse(simpleSelectors[2].classList.contains('selector-matches'));
      assert.strictEqual(simpleSelectors[3].textContent, '#inspected');
      assert.isTrue(simpleSelectors[3].classList.contains('selector-matches'));

      const newSelectorList = {
        selectors: [
          {text: '#inspected', range},
          {text: 'a', range},
          {text: 'hr', range},
        ],
        text: '#inspected, a, hr',
      };

      const rule = declaration.parentRule as SDK.CSSRule.CSSStyleRule;
      assert.exists(rule);

      connection.setSuccessHandler('CSS.getStyleSheetText',
                                   () => ({text: 'foo, #inspected, .bar, #inspected {\n  color: red;\n}'}));
      connection.setSuccessHandler('CSS.setRuleSelector', () => {
        rule.selectors = [
          {text: '#inspected'},
          {text: 'a'},
          {text: 'hr'},
        ] as typeof rule.selectors;
        return {
          selectorList: newSelectorList,
        };
      });

      let commitHandler: (element: Element, newText: string, oldText: string, context: unknown,
                          moveDirection: string) => void;
      sinon.stub(UI.InplaceEditor.InplaceEditor, 'startEditing').callsFake((element, config) => {
        commitHandler = config.commitHandler as typeof commitHandler;
        return {cancel: () => {}, commit: () => {}};
      });

      const selectorCommitted = expectCall(stubSelectorCommitted(section));

      section.startEditingSelector();
      commitHandler!(selectorElement, '#inspected, a, hr', 'foo, #inspected, .bar, #inspected', undefined, 'forward');

      await selectorCommitted;

      // The section renders a new selector element when editing ends.
      simpleSelectors = section.element.querySelectorAll('.selector .simple-selector');
      assert.lengthOf(simpleSelectors, 3);
      assert.strictEqual(simpleSelectors[0].textContent, '#inspected');
      assert.isTrue(simpleSelectors[0].classList.contains('selector-matches'));
      assert.strictEqual(simpleSelectors[1].textContent, 'a');
      assert.isFalse(simpleSelectors[1].classList.contains('selector-matches'));
      assert.strictEqual(simpleSelectors[2].textContent, 'hr');
      assert.isFalse(simpleSelectors[2].classList.contains('selector-matches'));
    });
  });

  it('renders ancestor rules with rich sub-selectors and specificity tooltips when parent rule is found', async () => {
    Common.Settings.Settings.instance().resolve(SDK.SDKSettings.textEditorIndentSettingDescriptor).set('  ');
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel);
    assert.exists(cssModel);
    const stylesSidebarPane = new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel);
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;

    const parentRule: Protocol.CSS.RuleMatch = {
      rule: {
        selectorList: {
          selectors: [
            {text: '.header', specificity: {a: 0, b: 1, c: 0}},
            {text: '.sidebar', specificity: {a: 0, b: 1, c: 0}},
          ],
          text: '.header, .sidebar',
        },
        origin,
        style: {cssProperties: [{name: 'display', value: 'flex'}], shorthandEntries: []},
      },
      matchingSelectors: [0],
    };

    const childRule: Protocol.CSS.RuleMatch = {
      rule: {
        nestingSelectors: ['.header, .sidebar'],
        ruleTypes: [Protocol.CSS.CSSRuleType.StyleRule],
        selectorList: {selectors: [{text: '& .title', specificity: {a: 0, b: 2, c: 0}}], text: '& .title'},
        origin,
        style: {cssProperties: [{name: 'color', value: 'blue'}], shorthandEntries: []},
      },
      matchingSelectors: [0],
    };

    const matchedStyles = await getMatchedStylesWithStylesheet({
      cssModel,
      origin,
      styleSheetId,
      matchedPayload: [parentRule, childRule],
      connection,
    });

    const declaration = matchedStyles.nodeStyles()[0];  // childRule declaration
    assert.exists(declaration);
    const section = new Elements.StylePropertiesSection.StylePropertiesSection(stylesSidebarPane, matchedStyles,
                                                                               declaration, 0, null, null, null);

    const ancestorList = section.element.querySelector('.ancestor-rule-list');
    assert.exists(ancestorList);
    const simpleSelectors = ancestorList.querySelectorAll('.simple-selector');
    assert.lengthOf(simpleSelectors, 2);
    assert.strictEqual(simpleSelectors[0].textContent, '.header');
    assert.isTrue(simpleSelectors[0].classList.contains('selector-matches'));
    assert.strictEqual(simpleSelectors[1].textContent, '.sidebar');
    assert.isFalse(simpleSelectors[1].classList.contains('selector-matches'));

    const tooltip = ancestorList.querySelector('devtools-tooltip');
    assert.exists(tooltip);
    assert.include(tooltip.textContent ?? '', 'Specificity: (0,1,0)');
  });

  it('highlights matching text in ancestor nesting headers when filter is active', async () => {
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel);
    assert.exists(cssModel);
    const stylesSidebarPane = new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel);
    sinon.stub(stylesSidebarPane, 'filterRegex').returns(new RegExp('header', 'i'));
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;

    const parentRule: Protocol.CSS.RuleMatch = {
      rule: {
        selectorList: {
          selectors: [
            {text: '.header', specificity: {a: 0, b: 1, c: 0}},
            {text: '.sidebar', specificity: {a: 0, b: 1, c: 0}},
          ],
          text: '.header, .sidebar',
        },
        origin,
        style: {cssProperties: [{name: 'display', value: 'flex'}], shorthandEntries: []},
      },
      matchingSelectors: [0],
    };

    const childRule: Protocol.CSS.RuleMatch = {
      rule: {
        nestingSelectors: ['.header, .sidebar'],
        ruleTypes: [Protocol.CSS.CSSRuleType.StyleRule],
        selectorList: {selectors: [{text: '& .title', specificity: {a: 0, b: 2, c: 0}}], text: '& .title'},
        origin,
        style: {cssProperties: [{name: 'color', value: 'blue'}], shorthandEntries: []},
      },
      matchingSelectors: [0],
    };

    const matchedStyles = await getMatchedStylesWithStylesheet({
      cssModel,
      origin,
      styleSheetId,
      matchedPayload: [parentRule, childRule],
      connection,
    });

    const declaration = matchedStyles.nodeStyles()[0];
    assert.exists(declaration);
    const section = new Elements.StylePropertiesSection.StylePropertiesSection(stylesSidebarPane, matchedStyles,
                                                                               declaration, 0, null, null, null);

    section.markSelectorHighlights();

    const ancestorList = section.element.querySelector('.ancestor-rule-list');
    assert.exists(ancestorList);
    const simpleSelectors = ancestorList.querySelectorAll('.simple-selector');
    assert.lengthOf(simpleSelectors, 2);
    assert.isTrue(simpleSelectors[0].classList.contains('filter-match'));
    assert.isFalse(simpleSelectors[1].classList.contains('filter-match'));
  });

  it('triggers node overlay highlight when hovering over ancestor nesting header selector', async () => {
    const target = createTarget({connection});
    const cssModel = target.model(SDK.CSSModel.CSSModel);
    assert.exists(cssModel);
    const domModel = target.model(SDK.DOMModel.DOMModel);
    assert.exists(domModel);
    const overlayModel = domModel.overlayModel();

    const node = SDK.DOMModel.DOMNode.create(domModel, null, false, {
      nodeId: 1 as Protocol.DOM.NodeId,
      backendNodeId: 1 as Protocol.DOM.BackendNodeId,
      nodeType: Node.ELEMENT_NODE,
      nodeName: 'DIV',
      localName: 'div',
      nodeValue: '',
    });

    const stylesSidebarPane = new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel);
    sinon.stub(stylesSidebarPane, 'node').returns(node);
    const clock = sinon.useFakeTimers();

    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;

    const parentRule: Protocol.CSS.RuleMatch = {
      rule: {
        selectorList: {
          selectors: [
            {text: '.header', specificity: {a: 0, b: 1, c: 0}},
            {text: '.sidebar', specificity: {a: 0, b: 1, c: 0}},
          ],
          text: '.header, .sidebar',
        },
        origin,
        style: {cssProperties: [{name: 'display', value: 'flex'}], shorthandEntries: []},
      },
      matchingSelectors: [0],
    };

    const childRule: Protocol.CSS.RuleMatch = {
      rule: {
        nestingSelectors: ['.header, .sidebar'],
        ruleTypes: [Protocol.CSS.CSSRuleType.StyleRule],
        selectorList: {selectors: [{text: '& .title', specificity: {a: 0, b: 2, c: 0}}], text: '& .title'},
        origin,
        style: {cssProperties: [{name: 'color', value: 'blue'}], shorthandEntries: []},
      },
      matchingSelectors: [0],
    };

    const matchedStyles = await getMatchedStylesWithStylesheet({
      cssModel,
      node,
      origin,
      styleSheetId,
      matchedPayload: [parentRule, childRule],
      connection,
    });

    const highlightSpy = sinon.spy(overlayModel, 'highlightInOverlay');
    const hideStub = sinon.stub(SDK.OverlayModel.OverlayModel, 'hideDOMNodeHighlight');

    const declaration = matchedStyles.nodeStyles()[0];
    assert.exists(declaration);
    const section = new Elements.StylePropertiesSection.StylePropertiesSection(stylesSidebarPane, matchedStyles,
                                                                               declaration, 0, null, null, null);

    const ancestorList = section.element.querySelector('.ancestor-rule-list');
    assert.exists(ancestorList);
    const selectorHeader = ancestorList.querySelector('.selector');
    assert.exists(selectorHeader);

    selectorHeader.dispatchEvent(new MouseEvent('mouseenter'));
    clock.tick(300);

    sinon.assert.calledOnceWithExactly(highlightSpy, {node, selectorList: '.header, .sidebar'}, 'all');

    selectorHeader.dispatchEvent(new MouseEvent('mouseleave'));
    sinon.assert.called(hideStub);
  });

  it('triggers node overlay highlight with resolved :is(...) selector when hovering nested section selector',
     async () => {
       const target = createTarget({connection});
       const cssModel = target.model(SDK.CSSModel.CSSModel);
       assert.exists(cssModel);
       const domModel = target.model(SDK.DOMModel.DOMModel);
       assert.exists(domModel);
       const overlayModel = domModel.overlayModel();

       const node = SDK.DOMModel.DOMNode.create(domModel, null, false, {
         nodeId: 1 as Protocol.DOM.NodeId,
         backendNodeId: 1 as Protocol.DOM.BackendNodeId,
         nodeType: Node.ELEMENT_NODE,
         nodeName: 'DIV',
         localName: 'div',
         nodeValue: '',
       });

       const stylesSidebarPane = new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel);
       sinon.stub(stylesSidebarPane, 'node').returns(node);

       const origin = Protocol.CSS.StyleSheetOrigin.Regular;
       const styleSheetId = '0' as Protocol.DOM.StyleSheetId;

       const parentRule: Protocol.CSS.RuleMatch = {
         rule: {
           selectorList: {selectors: [{text: '.card', specificity: {a: 0, b: 1, c: 0}}], text: '.card'},
           origin,
           style: {cssProperties: [{name: 'display', value: 'flex'}], shorthandEntries: []},
         },
         matchingSelectors: [0],
       };

       const childRule: Protocol.CSS.RuleMatch = {
         rule: {
           nestingSelectors: ['.card'],
           ruleTypes: [Protocol.CSS.CSSRuleType.StyleRule],
           selectorList: {selectors: [{text: '& .title', specificity: {a: 0, b: 2, c: 0}}], text: '& .title'},
           origin,
           style: {cssProperties: [{name: 'color', value: 'blue'}], shorthandEntries: []},
         },
         matchingSelectors: [0],
       };

       const matchedStyles = await getMatchedStylesWithStylesheet({
         cssModel,
         node,
         origin,
         styleSheetId,
         matchedPayload: [parentRule, childRule],
         connection,
       });

       const highlightSpy = sinon.spy(overlayModel, 'highlightInOverlay');

       const declaration = matchedStyles.nodeStyles()[0];
       assert.exists(declaration);
       const section = new Elements.StylePropertiesSection.StylePropertiesSection(stylesSidebarPane, matchedStyles,
                                                                                  declaration, 0, null, null, null);

       const clock = sinon.useFakeTimers();

       const selectorElement = section.element.querySelector('.selector:not(.ancestor-rule-list *)');
       assert.exists(selectorElement);
       selectorElement.dispatchEvent(new MouseEvent('mouseenter'));
       clock.tick(300);
       sinon.assert.calledWith(highlightSpy, {node, selectorList: ':is(.card) .title'}, 'all');
     });

  it('highlights rule selectors in overlay when hovering selector container', async () => {
    const target = createTarget({connection});
    const cssModel = target.model(SDK.CSSModel.CSSModel)!;
    const domModel = target.model(SDK.DOMModel.DOMModel)!;
    const node = SDK.DOMModel.DOMNode.create(domModel, null, false, {
      nodeId: 1 as Protocol.DOM.NodeId,
      backendNodeId: 1 as Protocol.DOM.BackendNodeId,
      nodeType: Node.ELEMENT_NODE,
      nodeName: 'DIV',
      localName: 'div',
      nodeValue: '',
    });
    const stylesSidebarPane = new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel);
    sinon.stub(stylesSidebarPane, 'node').returns(node);
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const matchedStyles = await getMatchedStylesWithStylesheet({
      cssModel,
      node,
      origin,
      styleSheetId,
      matchedPayload: [{
        rule: {
          selectorList: {selectors: [{text: '#hovered-rule'}, {text: '.extra'}], text: '#hovered-rule, .extra'},
          origin,
          styleSheetId,
          style: {cssProperties: [{name: 'color', value: 'red'}], shorthandEntries: []},
        },
        matchingSelectors: [0],
      }],
      connection,
    });
    const highlightSpy = sinon.spy(domModel.overlayModel(), 'highlightInOverlay');
    const hideStub = sinon.stub(SDK.OverlayModel.OverlayModel, 'hideDOMNodeHighlight');
    const section = new Elements.StylePropertiesSection.StylePropertiesSection(
        stylesSidebarPane, matchedStyles, matchedStyles.nodeStyles()[0], 0, null, null, null);
    const clock = sinon.useFakeTimers();
    try {
      const selectorElement = section.element.querySelector('.selector')!;
      selectorElement.dispatchEvent(new MouseEvent('mouseenter'));
      clock.tick(300);
      sinon.assert.calledOnceWithExactly(highlightSpy, {node, selectorList: '#hovered-rule, .extra'}, 'all');
      selectorElement.dispatchEvent(new MouseEvent('mouseleave'));
      sinon.assert.called(hideStub);
    } finally {
      clock.restore();
    }
  });

  it('renders rule origin link with mapped selector line number regardless of start column offset', async () => {
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel)!;
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const range = {startLine: 12, startColumn: 18, endLine: 14, endColumn: 1};
    const matchedStyles = await getMatchedStylesWithStylesheet({
      cssModel,
      origin,
      styleSheetId,
      sourceURL: 'http://example.com/styles.css',
      startLine: 5,
      startColumn: 4,
      matchedPayload: [{
        rule: {
          selectorList: {selectors: [{text: '.offset-selector', range}], text: '.offset-selector'},
          origin,
          styleSheetId,
          style: {cssProperties: [{name: 'color', value: 'green'}], shorthandEntries: [], range},
        },
        matchingSelectors: [0],
      }],
      connection,
    });
    const linkifier = sinon.createStubInstance(Components.Linkifier.Linkifier);
    Elements.StylePropertiesSection.StylePropertiesSection.createRuleOriginNode(
        matchedStyles, linkifier, matchedStyles.nodeStyles()[0].parentRule);
    sinon.assert.calledOnce(linkifier.linkifyCSSLocation);
    assert.strictEqual(linkifier.linkifyCSSLocation.args[0][0].lineNumber, 17);
    assert.strictEqual(linkifier.linkifyCSSLocation.args[0][0].columnNumber, 18);
  });

  it('truncates rules with more than 50 properties and expands all on clicking Show all', async () => {
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel)!;
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const cssProperties = Array.from({length: 105}, (_, i) => ({name: `--prop-${i}`, value: `${i}px`}));
    const matchedStyles = await getMatchedStylesWithStylesheet({
      cssModel,
      origin,
      styleSheetId,
      matchedPayload: [{
        rule: {
          selectorList: {selectors: [{text: 'div'}], text: 'div'},
          origin,
          styleSheetId,
          style: {cssProperties, shorthandEntries: []},
        },
        matchingSelectors: [0],
      }],
      connection,
    });
    const section = new Elements.StylePropertiesSection.StylePropertiesSection(
        new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel), matchedStyles,
        matchedStyles.nodeStyles()[0], 0, null, null, null);
    assert.strictEqual(section.propertiesTreeOutline.rootElement().childCount(), 50);
    const showAllButton = section.element.querySelector('.styles-show-all') as HTMLElement;
    assert.isFalse(showAllButton.hidden);
    assert.include(showAllButton.textContent ?? '', '55');
    showAllButton.click();
    assert.strictEqual(section.propertiesTreeOutline.rootElement().childCount(), 105);
    assert.isTrue(showAllButton.hidden);
  });

  it('supports editing selector text via setSelectorText and undoing via DOMModelUndoStack', async () => {
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel)!;
    const {changeTracker, node} = createChangeTrackingSetup(cssModel);
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const range = {startLine: 0, startColumn: 0, endLine: 0, endColumn: 4};
    const matchedStyles = await getMatchedStylesWithStylesheet({
      cssModel,
      node,
      origin,
      styleSheetId,
      matchedPayload: [{
        rule: {
          selectorList: {selectors: [{text: '.old', range}], text: '.old'},
          origin,
          styleSheetId,
          style: {cssProperties: [{name: 'color', value: 'red'}], shorthandEntries: [], range},
        },
        matchingSelectors: [0],
      }],
      connection,
    });
    connection.setSuccessHandler('CSS.setRuleSelector',
                                 () => ({
                                   selectorList: {selectors: [{text: '.updated', range}], text: '.updated'},
                                 }));
    let undoCalled = false;
    connection.setSuccessHandler('DOM.undo', () => {
      undoCalled = true;
      return {};
    });
    let redoCalled = false;
    connection.setSuccessHandler('DOM.redo', () => {
      redoCalled = true;
      return {};
    });
    const section = new Elements.StylePropertiesSection.StylePropertiesSection(
        new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel, changeTracker), matchedStyles,
        matchedStyles.nodeStyles()[0], 0, null, null, null);
    cssModel.addEventListener(SDK.CSSModel.Events.StyleSheetChanged, event => {
      if (event.data.edit) {
        section.styleSheetEdited(event.data.edit);
      }
    });
    const rule = matchedStyles.nodeStyles()[0].parentRule as SDK.CSSRule.CSSStyleRule;
    await section.setHeaderText(rule, '.updated');
    assert.strictEqual(rule.selectorText(), '.updated');
    sinon.assert.calledOnceWithExactly(
        changeTracker.trackChange,
        'Changed style rule selector from ".old" to ".updated"',
        sinon.match.object,
    );
    await SDK.DOMModel.DOMModelUndoStack.instance().undo();
    assert.isTrue(undoCalled);
    await SDK.DOMModel.DOMModelUndoStack.instance().redo();
    assert.isTrue(redoCalled);
  });

  it('updates rule header media element when editing @media query text', async () => {
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel)!;
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const range = {startLine: 0, startColumn: 7, endLine: 0, endColumn: 25};
    const matchedStyles = await getMatchedStylesWithStylesheet({
      cssModel,
      origin,
      styleSheetId,
      isMutable: true,
      matchedPayload: [{
        rule: {
          selectorList: {selectors: [{text: 'div', range}], text: 'div'},
          origin,
          styleSheetId,
          media: [{text: '(max-width: 600px)', source: Protocol.CSS.CSSMediaSource.MediaRule, styleSheetId, range}],
          ruleTypes: [Protocol.CSS.CSSRuleType.MediaRule],
          style: {cssProperties: [{name: 'color', value: 'red'}], shorthandEntries: [], styleSheetId, range},
        },
        matchingSelectors: [0],
      }],
      connection,
    });
    const setMediaStub = sinon.stub(cssModel, 'setMediaText').resolves(true);
    const stylesSidebarPane = new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel);
    sinon.stub(stylesSidebarPane, 'cssModel').returns(cssModel);
    const refreshSpy = sinon.spy(stylesSidebarPane, 'refreshUpdate');
    const section = new Elements.StylePropertiesSection.StylePropertiesSection(
        stylesSidebarPane, matchedStyles, matchedStyles.nodeStyles()[0], 0, null, null, null);
    const rule = matchedStyles.nodeStyles()[0].parentRule as SDK.CSSRule.CSSStyleRule;
    const queryEl = document.createElement('div');
    queryEl.classList.add('query');
    await (section as unknown as {
      editingMediaCommitted: (q: SDK.CSSMedia.CSSMedia, el: Element, newText: string, oldText: string, ctx: unknown,
                              dir: string) => Promise<void>,
    }).editingMediaCommitted(rule.media[0], queryEl, '(min-width: 800px)', '(max-width: 600px)', undefined, 'forward');
    sinon.assert.calledOnceWithExactly(setMediaStub, styleSheetId, sinon.match.any, '(min-width: 800px)');
    sinon.assert.calledOnce(refreshSpy);
  });

  describe('query change tracking', () => {
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    // The query prelude and the selector must have distinct ranges, otherwise
    // CSSStyleRule.rebase treats the query edit as a selector edit.
    const selectorRange = {startLine: 1, startColumn: 2, endLine: 1, endColumn: 5};
    const range = {startLine: 0, startColumn: 7, endLine: 0, endColumn: 25};

    async function setupSection(rulePayload: Partial<Protocol.CSS.CSSRule>) {
      const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel)!;
      const {changeTracker, node} = createChangeTrackingSetup(cssModel);
      const matchedStyles = await getMatchedStylesWithStylesheet({
        cssModel,
        node,
        origin,
        styleSheetId,
        isMutable: true,
        matchedPayload: [{
          rule: {
            selectorList: {selectors: [{text: 'div', range: selectorRange}], text: 'div'},
            origin,
            styleSheetId,
            style: {
              cssProperties: [{name: 'color', value: 'red'}],
              shorthandEntries: [],
              styleSheetId,
              range: selectorRange,
            },
            ...rulePayload,
          },
          matchingSelectors: [0],
        }],
        connection,
      });
      const stylesSidebarPane = new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel, changeTracker);
      sinon.stub(stylesSidebarPane, 'cssModel').returns(cssModel);
      const section = new Elements.StylePropertiesSection.StylePropertiesSection(
          stylesSidebarPane, matchedStyles, matchedStyles.nodeStyles()[0], 0, null, null, null);
      cssModel.addEventListener(SDK.CSSModel.Events.StyleSheetChanged, event => {
        if (event.data.edit) {
          section.styleSheetEdited(event.data.edit);
        }
      });
      const rule = matchedStyles.nodeStyles()[0].parentRule as SDK.CSSRule.CSSStyleRule;
      return {changeTracker, rule, section};
    }

    it('tracks @media query changes using the query text from before the edit', async () => {
      const {changeTracker, rule, section} = await setupSection({
        media: [{text: '(max-width: 600px)', source: Protocol.CSS.CSSMediaSource.MediaRule, styleSheetId, range}],
        ruleTypes: [Protocol.CSS.CSSRuleType.MediaRule],
      });
      connection.setSuccessHandler(
          'CSS.setMediaText',
          () => ({
            media: {text: '(min-width: 800px)', source: Protocol.CSS.CSSMediaSource.MediaRule, styleSheetId, range},
          }));

      assert.isTrue(await section.setQueryText(rule.media[0], '(min-width: 800px)'));

      // The SDK model is rebased synchronously, so a naive implementation would see the new text as the old one.
      assert.strictEqual(rule.media[0].text, '(min-width: 800px)');
      sinon.assert.calledOnceWithExactly(
          changeTracker.trackChange,
          'Changed @media query from "(max-width: 600px)" to "(min-width: 800px)"',
          sinon.match.object,
      );
    });

    it('tracks clearing an @scope query', async () => {
      const {changeTracker, rule, section} = await setupSection({
        scopes: [{text: '(.card)', styleSheetId, range}],
        ruleTypes: [Protocol.CSS.CSSRuleType.ScopeRule],
      });
      connection.setSuccessHandler('CSS.setScopeText', () => ({scope: {text: '', styleSheetId, range}}));

      assert.isTrue(await section.setQueryText(rule.scopes[0], ''));

      sinon.assert.calledOnceWithExactly(changeTracker.trackChange, 'Cleared @scope query "(.card)"',
                                         sinon.match.object);
    });

    it('does not track when the query edit fails', async () => {
      const {changeTracker, rule, section} = await setupSection({
        containerQueries: [{
          text: '(min-width: 400px)',
          conditionText: 'sidebar (min-width: 400px)',
          name: 'sidebar',
          styleSheetId,
          range,
        }],
        ruleTypes: [Protocol.CSS.CSSRuleType.ContainerRule],
      });
      connection.setFailureHandler('CSS.setContainerQueryConditionText',
                                   () => ({code: -32000, message: 'invalid container query'}));

      assert.isFalse(await section.setQueryText(rule.containerQueries[0], 'sidebar (min-width'));

      sinon.assert.notCalled(changeTracker.trackChange);
    });
  });

  it('adds a new rule creating a new editable StylePropertiesSection', async () => {
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel)!;
    const {changeTracker, node} = createChangeTrackingSetup(cssModel);
    const stylesSidebarPane = new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel, changeTracker);
    sinon.stub(stylesSidebarPane, 'cssModel').returns(cssModel);
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const range = {startLine: 0, startColumn: 0, endLine: 0, endColumn: 12};
    const matchedStyles = await getMatchedStylesWithStylesheet({
      cssModel,
      node,
      origin,
      styleSheetId,
      isMutable: true,
      matchedPayload: [{
        rule: {
          selectorList: {selectors: [{text: 'div', range}], text: 'div'},
          origin,
          styleSheetId,
          style: {cssProperties: [], shorthandEntries: [], styleSheetId, range},
        },
        matchingSelectors: [0],
      }],
      connection,
    });
    connection.setSuccessHandler('CSS.addRule',
                                 () => ({
                                   rule: {
                                     selectorList: {selectors: [{text: '.added-rule', range}], text: '.added-rule'},
                                     origin,
                                     styleSheetId,
                                     style: {cssProperties: [], shorthandEntries: [], styleSheetId, range},
                                   },
                                 }));
    const header = cssModel.styleSheetHeaderForId(styleSheetId)!;
    const declRange = matchedStyles.nodeStyles()[0].range!;
    const blankSection = new Elements.StylePropertiesSection.BlankStylePropertiesSection(
        stylesSidebarPane, matchedStyles, 'div', header, declRange, matchedStyles.nodeStyles()[0], 1);
    assert.isTrue(blankSection.isBlank);
    const selectorCommitted = expectCall(stubSelectorCommitted(blankSection));
    blankSection.editingSelectorCommitted(blankSection.element, '.added-rule', 'div', undefined, '');
    await selectorCommitted;
    assert.isFalse(blankSection.isBlank);
    assert.strictEqual(blankSection.headerText(), '.added-rule');
    sinon.assert.calledOnceWithExactly(
        changeTracker.trackChange,
        'Added style rule ".added-rule"',
        sinon.match.object,
    );
  });

  it('moves focus to property editing when committing new rule selector on colon', async () => {
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel)!;
    const stylesSidebarPane = new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel);
    sinon.stub(stylesSidebarPane, 'cssModel').returns(cssModel);
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const range = {startLine: 0, startColumn: 0, endLine: 0, endColumn: 10};
    const matchedStyles = await getMatchedStylesWithStylesheet({
      cssModel,
      origin,
      styleSheetId,
      isMutable: true,
      matchedPayload: [{
        rule: {
          selectorList: {selectors: [{text: 'div', range}], text: 'div'},
          origin,
          styleSheetId,
          style: {cssProperties: [], shorthandEntries: [], styleSheetId, range},
        },
        matchingSelectors: [0],
      }],
      connection,
    });
    connection.setSuccessHandler('CSS.addRule',
                                 () => ({
                                   rule: {
                                     selectorList: {selectors: [{text: '.colon-rule', range}], text: '.colon-rule'},
                                     origin,
                                     styleSheetId,
                                     style: {cssProperties: [], shorthandEntries: [], styleSheetId, range},
                                   },
                                 }));
    const header = cssModel.styleSheetHeaderForId(styleSheetId)!;
    const insertRange = new TextUtils.TextRange.TextRange(1, 0, 1, 0);
    const blankSection = new Elements.StylePropertiesSection.BlankStylePropertiesSection(
        stylesSidebarPane, matchedStyles, 'div', header, insertRange, matchedStyles.nodeStyles()[0], 1);
    const container = document.createElement('div');
    container.appendChild(blankSection.element);
    const moveSpy = sinon.spy(blankSection, 'moveEditorFromSelector');
    const selectorCommitted = expectCall(stubSelectorCommitted(blankSection));
    blankSection.editingSelectorCommitted(blankSection.element, '.colon-rule', 'div', undefined, 'forward');
    await selectorCommitted;
    sinon.assert.calledOnceWithExactly(moveSpy, 'forward');
    assert.strictEqual(blankSection.propertiesTreeOutline.rootElement().childCount(), 1);
  });

  it('moves focus to first property when committing new rule selector on Tab', async () => {
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel)!;
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const range = {startLine: 0, startColumn: 0, endLine: 0, endColumn: 10};
    const matchedStyles = await getMatchedStylesWithStylesheet({
      cssModel,
      origin,
      styleSheetId,
      isMutable: true,
      matchedPayload: [{
        rule: {
          selectorList: {selectors: [{text: 'div', range}], text: 'div'},
          origin,
          styleSheetId,
          style: {cssProperties: [], shorthandEntries: [], styleSheetId, range},
        },
        matchingSelectors: [0],
      }],
      connection,
    });
    const section = new Elements.StylePropertiesSection.StylePropertiesSection(
        new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel), matchedStyles,
        matchedStyles.nodeStyles()[0], 0, null, null, null);
    const addBlankSpy = sinon.spy(section, 'addNewBlankProperty');
    section.moveEditorFromSelector('forward');
    sinon.assert.calledOnce(addBlankSpy);
    assert.strictEqual(section.propertiesTreeOutline.rootElement().childCount(), 1);
  });

  it('appends new rule at the end of a specific target stylesheet', async () => {
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel)!;
    const stylesSidebarPane = new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel);
    sinon.stub(stylesSidebarPane, 'cssModel').returns(cssModel);
    const dummyNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    dummyNode.simpleSelector.returns('div');
    sinon.stub(stylesSidebarPane, 'node').returns(dummyNode);
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = 'target-sheet' as Protocol.DOM.StyleSheetId;
    const range = {startLine: 0, startColumn: 0, endLine: 1, endColumn: 20};
    const matchedStyles = await getMatchedStylesWithStylesheet({
      cssModel,
      origin,
      styleSheetId,
      matchedPayload: [{
        rule: {
          selectorList: {selectors: [{text: 'div', range}], text: 'div'},
          origin,
          styleSheetId,
          style: {cssProperties: [], shorthandEntries: [], styleSheetId, range},
        },
        matchingSelectors: [0],
      }],
      connection,
    });
    const header = cssModel.styleSheetHeaderForId(styleSheetId)!;
    sinon.stub(header, 'requestContentData')
        .resolves(
            new TextUtils.ContentData.ContentData('div { color: red; }\nspan { color: blue; }', false, 'text/css'));
    const firstSection = new Elements.StylePropertiesSection.StylePropertiesSection(
        stylesSidebarPane, matchedStyles, matchedStyles.nodeStyles()[0], 0, null, null, null);
    stylesSidebarPane.sectionBlocks =
        [new Elements.StylesSidebarPane.SectionBlock(null), new Elements.StylesSidebarPane.SectionBlock(null)];
    stylesSidebarPane.sectionBlocks[0].sections = [firstSection];
    const addBlankSpy = sinon.spy(stylesSidebarPane, 'addBlankSection');
    await (stylesSidebarPane as unknown as {
      createNewRuleInStyleSheet: (h: SDK.CSSStyleSheetHeader.CSSStyleSheetHeader) => Promise<void>,
    }).createNewRuleInStyleSheet(header);
    sinon.assert.calledOnce(addBlankSpy);
    const passedRange = addBlankSpy.firstCall.args[2];
    assert.strictEqual(passedRange.startLine, 1);
    assert.strictEqual(passedRange.startColumn, 21);
  });

  it('rebases rule ranges after selector edit so subsequent property setDisabled succeeds', async () => {
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel)!;
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const selRange = {startLine: 0, startColumn: 0, endLine: 0, endColumn: 4};
    const styleRange = {startLine: 0, startColumn: 6, endLine: 0, endColumn: 18};
    const propRange = {startLine: 0, startColumn: 7, endLine: 0, endColumn: 17};
    const matchedStyles = await getMatchedStylesWithStylesheet({
      cssModel,
      origin,
      styleSheetId,
      isMutable: true,
      matchedPayload: [{
        rule: {
          selectorList: {selectors: [{text: '.old', range: selRange}], text: '.old'},
          origin,
          styleSheetId,
          style: {
            cssProperties: [{name: 'color', value: 'red', text: 'color: red;', range: propRange}],
            shorthandEntries: [],
            styleSheetId,
            range: styleRange,
          },
        },
        matchingSelectors: [0],
      }],
      connection,
    });
    const section = new Elements.StylePropertiesSection.StylePropertiesSection(
        new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel), matchedStyles,
        matchedStyles.nodeStyles()[0], 0, null, null, null);
    const rule = matchedStyles.nodeStyles()[0].parentRule as SDK.CSSRule.CSSStyleRule;
    const edit =
        new SDK.CSSModel.Edit(styleSheetId, TextUtils.TextRange.TextRange.fromObject(selRange), '.longer-selector',
                              {selectors: [{text: '.longer-selector', range: selRange}], text: '.longer-selector'});
    section.styleSheetEdited(edit);
    assert.strictEqual(rule.style.range!.startColumn, 18);
    const setStyleTextsStub = sinon.stub(cssModel, 'setStyleText').resolves(true);
    const prop = matchedStyles.nodeStyles()[0].leadingProperties()[0];
    const disabledResult = await prop.setDisabled(true);
    assert.isTrue(disabledResult);
    sinon.assert.calledOnce(setStyleTextsStub);
  });

  it('keeps CSSStyleSheetHeader sourceMap attached when editing rule or property', async () => {
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel)!;
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const selRange = {startLine: 0, startColumn: 0, endLine: 0, endColumn: 7};
    const styleRange = {startLine: 0, startColumn: 9, endLine: 1, endColumn: 1};
    sinon.stub(SDK.PageResourceLoader.PageResourceLoader.instance(), 'loadResource').resolves({
      content: '{"version":3,"sources":["app.scss"],"mappings":"AAAA"}',
    });
    const matchedStyles = await getMatchedStylesWithStylesheet({
      cssModel,
      origin,
      styleSheetId,
      sourceURL: 'http://example.com/app.css',
      sourceMapURL: 'http://example.com/app.css.map',
      isMutable: true,
      matchedPayload: [{
        rule: {
          selectorList: {selectors: [{text: '.mapped', range: selRange}], text: '.mapped'},
          origin,
          styleSheetId,
          style:
              {cssProperties: [{name: 'color', value: 'red'}], shorthandEntries: [], styleSheetId, range: styleRange},
        },
        matchingSelectors: [0],
      }],
      connection,
    });
    const header = cssModel.styleSheetHeaderForId(styleSheetId)!;
    const sourceMap = await cssModel.sourceMapManager().sourceMapForClientPromise(header);
    assert.exists(sourceMap);
    const section = new Elements.StylePropertiesSection.StylePropertiesSection(
        new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel), matchedStyles,
        matchedStyles.nodeStyles()[0], 0, null, null, null);
    section.styleSheetEdited(
        new SDK.CSSModel.Edit(styleSheetId, TextUtils.TextRange.TextRange.fromObject(selRange), '.mapped2',
                              {selectors: [{text: '.mapped2', range: selRange}], text: '.mapped2'}));
    assert.strictEqual(cssModel.sourceMapManager().sourceMapForClient(header), sourceMap);
  });

  it('displays exact source line numbers for multi-line rules in section header', async () => {
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel)!;
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const range1 = {startLine: 2, startColumn: 0, endLine: 6, endColumn: 1};
    const range2 = {startLine: 8, startColumn: 2, endLine: 12, endColumn: 1};
    const matchedStyles = await getMatchedStylesWithStylesheet({
      cssModel,
      origin,
      styleSheetId,
      sourceURL: 'http://example.com/multiline.css',
      matchedPayload: [
        {
          rule: {
            selectorList: {selectors: [{text: '.first', range: range1}], text: '.first'},
            origin,
            styleSheetId,
            style: {cssProperties: [{name: 'color', value: 'red'}], shorthandEntries: [], range: range1},
          },
          matchingSelectors: [0],
        },
        {
          rule: {
            selectorList: {selectors: [{text: '.second', range: range2}], text: '.second'},
            origin,
            styleSheetId,
            style: {cssProperties: [{name: 'color', value: 'blue'}], shorthandEntries: [], range: range2},
          },
          matchingSelectors: [0],
        },
      ],
      connection,
    });
    const linkifier = sinon.createStubInstance(Components.Linkifier.Linkifier);
    Elements.StylePropertiesSection.StylePropertiesSection.createRuleOriginNode(
        matchedStyles, linkifier, matchedStyles.nodeStyles()[0].parentRule);
    Elements.StylePropertiesSection.StylePropertiesSection.createRuleOriginNode(
        matchedStyles, linkifier, matchedStyles.nodeStyles()[1].parentRule);
    assert.strictEqual(linkifier.linkifyCSSLocation.firstCall.args[0].lineNumber, 8);
    assert.strictEqual(linkifier.linkifyCSSLocation.secondCall.args[0].lineNumber, 2);
  });

  it('displays <style> tag line offsets for inline stylesheet rules', async () => {
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel)!;
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const range = {startLine: 3, startColumn: 4, endLine: 5, endColumn: 1};
    const matchedStyles = await getMatchedStylesWithStylesheet({
      cssModel,
      origin,
      styleSheetId,
      sourceURL: 'http://example.com/inline.html',
      isInline: true,
      startLine: 10,
      startColumn: 2,
      matchedPayload: [{
        rule: {
          selectorList: {selectors: [{text: '.inline-rule', range}], text: '.inline-rule'},
          origin,
          styleSheetId,
          style: {cssProperties: [{name: 'display', value: 'block'}], shorthandEntries: [], range},
        },
        matchingSelectors: [0],
      }],
      connection,
    });
    const linkifier = sinon.createStubInstance(Components.Linkifier.Linkifier);
    Elements.StylePropertiesSection.StylePropertiesSection.createRuleOriginNode(
        matchedStyles, linkifier, matchedStyles.nodeStyles()[0].parentRule);
    sinon.assert.calledOnce(linkifier.linkifyCSSLocation);
    assert.strictEqual(linkifier.linkifyCSSLocation.firstCall.args[0].lineNumber, 13);
    assert.strictEqual(linkifier.linkifyCSSLocation.firstCall.args[0].columnNumber, 4);
  });

  it('recovers accurate line numbers for valid rules following malformed CSS rules', async () => {
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel)!;
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const validRange = {startLine: 15, startColumn: 0, endLine: 17, endColumn: 1};
    const matchedStyles = await getMatchedStylesWithStylesheet({
      cssModel,
      origin,
      styleSheetId,
      sourceURL: 'http://example.com/malformed.css',
      matchedPayload: [{
        rule: {
          selectorList: {selectors: [{text: '.recovered', range: validRange}], text: '.recovered'},
          origin,
          styleSheetId,
          style: {cssProperties: [{name: 'opacity', value: '1'}], shorthandEntries: [], range: validRange},
        },
        matchingSelectors: [0],
      }],
      connection,
    });
    const linkifier = sinon.createStubInstance(Components.Linkifier.Linkifier);
    Elements.StylePropertiesSection.StylePropertiesSection.createRuleOriginNode(
        matchedStyles, linkifier, matchedStyles.nodeStyles()[0].parentRule);
    assert.strictEqual(linkifier.linkifyCSSLocation.firstCall.args[0].lineNumber, 15);
  });

  it('updates header source location link of subsequent rules when inserting a new property', async () => {
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel)!;
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const range1 = {startLine: 0, startColumn: 6, endLine: 2, endColumn: 0};
    const range2 = {startLine: 4, startColumn: 6, endLine: 6, endColumn: 0};
    const matchedStyles = await getMatchedStylesWithStylesheet({
      cssModel,
      origin,
      styleSheetId,
      sourceURL: 'http://example.com/update1.css',
      matchedPayload: [
        {
          rule: {
            selectorList: {selectors: [{text: '.r1', range: range1}], text: '.r1'},
            origin,
            styleSheetId,
            style: {cssProperties: [{name: 'color', value: 'red'}], shorthandEntries: [], styleSheetId, range: range1},
          },
          matchingSelectors: [0],
        },
        {
          rule: {
            selectorList: {selectors: [{text: '.r2', range: range2}], text: '.r2'},
            origin,
            styleSheetId,
            style: {cssProperties: [{name: 'color', value: 'blue'}], shorthandEntries: [], styleSheetId, range: range2},
          },
          matchingSelectors: [0],
        },
      ],
      connection,
    });
    const stylesSidebarPane = new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel);
    const section2 = new Elements.StylePropertiesSection.StylePropertiesSection(
        stylesSidebarPane, matchedStyles, matchedStyles.nodeStyles()[0], 0, null, null, null);
    const insertEdit = new SDK.CSSModel.Edit(
        styleSheetId,
        TextUtils.TextRange.TextRange.fromObject({startLine: 1, startColumn: 12, endLine: 1, endColumn: 12}),
        '\n  margin: 0;', null);
    section2.styleSheetEdited(insertEdit);
    assert.strictEqual(section2.style().range!.startLine, 5);
  });

  it('updates header source location links of subsequent rules when editing a multiline selector', async () => {
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel)!;
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const range2 = {startLine: 4, startColumn: 6, endLine: 6, endColumn: 0};
    const matchedStyles = await getMatchedStylesWithStylesheet({
      cssModel,
      origin,
      styleSheetId,
      sourceURL: 'http://example.com/update2.css',
      matchedPayload: [{
        rule: {
          selectorList: {selectors: [{text: '.r2', range: range2}], text: '.r2'},
          origin,
          styleSheetId,
          style: {cssProperties: [{name: 'color', value: 'blue'}], shorthandEntries: [], styleSheetId, range: range2},
        },
        matchingSelectors: [0],
      }],
      connection,
    });
    const stylesSidebarPane = new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel);
    const section2 = new Elements.StylePropertiesSection.StylePropertiesSection(
        stylesSidebarPane, matchedStyles, matchedStyles.nodeStyles()[0], 0, null, null, null);
    const selectorEdit = new SDK.CSSModel.Edit(
        styleSheetId,
        TextUtils.TextRange.TextRange.fromObject({startLine: 0, startColumn: 0, endLine: 0, endColumn: 3}),
        '.a,\n.b,\n.c', null);
    section2.styleSheetEdited(selectorEdit);
    assert.strictEqual(section2.style().range!.startLine, 6);
  });

  it('updates rule ranges and header links of subsequent rules when disabling a property', async () => {
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel)!;
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const range2 = {startLine: 5, startColumn: 8, endLine: 7, endColumn: 0};
    const matchedStyles = await getMatchedStylesWithStylesheet({
      cssModel,
      origin,
      styleSheetId,
      sourceURL: 'http://example.com/update3.css',
      matchedPayload: [{
        rule: {
          selectorList: {selectors: [{text: '.r2', range: range2}], text: '.r2'},
          origin,
          styleSheetId,
          style: {cssProperties: [{name: 'color', value: 'blue'}], shorthandEntries: [], styleSheetId, range: range2},
        },
        matchingSelectors: [0],
      }],
      connection,
    });
    const section2 = new Elements.StylePropertiesSection.StylePropertiesSection(
        new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel), matchedStyles,
        matchedStyles.nodeStyles()[0], 0, null, null, null);
    const disableEdit = new SDK.CSSModel.Edit(
        styleSheetId,
        TextUtils.TextRange.TextRange.fromObject({startLine: 1, startColumn: 2, endLine: 1, endColumn: 14}),
        '/* color: red; */\n/* padding: 0; */', null);
    section2.styleSheetEdited(disableEdit);
    assert.strictEqual(section2.style().range!.startLine, 6);
  });

  it('updates header links of subsequent rules when editing a pseudo-element rule', async () => {
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel)!;
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const rangeAfter = {startLine: 8, startColumn: 4, endLine: 10, endColumn: 0};
    const matchedStyles = await getMatchedStylesWithStylesheet({
      cssModel,
      origin,
      styleSheetId,
      sourceURL: 'http://example.com/update4.css',
      matchedPayload: [{
        rule: {
          selectorList: {selectors: [{text: '.after-pseudo', range: rangeAfter}], text: '.after-pseudo'},
          origin,
          styleSheetId,
          style: {cssProperties: [{name: 'top', value: '0'}], shorthandEntries: [], styleSheetId, range: rangeAfter},
        },
        matchingSelectors: [0],
      }],
      connection,
    });
    const sectionAfter = new Elements.StylePropertiesSection.StylePropertiesSection(
        new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel), matchedStyles,
        matchedStyles.nodeStyles()[0], 0, null, null, null);
    const pseudoEdit = new SDK.CSSModel.Edit(
        styleSheetId,
        TextUtils.TextRange.TextRange.fromObject({startLine: 2, startColumn: 0, endLine: 2, endColumn: 12}),
        'div::before {\n  content: "";\n}', null);
    sectionAfter.styleSheetEdited(pseudoEdit);
    assert.strictEqual(sectionAfter.style().range!.startLine, 10);
  });

  it('removes the added rule section when undoing addNewRule via DOMModelUndoStack', async () => {
    const target = createTarget({connection});
    const domModel = target.model(SDK.DOMModel.DOMModel)!;
    const cssModel = target.model(SDK.CSSModel.CSSModel)!;
    await cssModel.resumeModel();
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const selectorRange = {startLine: 0, startColumn: 0, endLine: 0, endColumn: 3};
    const styleRange = {startLine: 0, startColumn: 4, endLine: 0, endColumn: 10};
    const baseRule: Protocol.CSS.RuleMatch = {
      rule: {
        selectorList: {selectors: [{text: 'div', range: selectorRange}], text: 'div'},
        origin,
        styleSheetId,
        style: {cssProperties: [], shorthandEntries: [], styleSheetId, range: styleRange},
      },
      matchingSelectors: [0],
    };
    const addedRuleSelectorRange = {startLine: 1, startColumn: 0, endLine: 1, endColumn: 10};
    const addedRuleStyleRange = {startLine: 1, startColumn: 11, endLine: 1, endColumn: 20};
    const addedRuleMatch: Protocol.CSS.RuleMatch = {
      rule: {
        selectorList: {selectors: [{text: '.undo-rule', range: addedRuleSelectorRange}], text: '.undo-rule'},
        origin,
        styleSheetId,
        style: {cssProperties: [], shorthandEntries: [], styleSheetId, range: addedRuleStyleRange},
      },
      matchingSelectors: [0],
    };
    const matchedStyles = await getMatchedStylesWithStylesheet({
      cssModel,
      origin,
      styleSheetId,
      isMutable: true,
      matchedPayload: [baseRule],
      connection,
    });
    const node = matchedStyles.node();
    (node.domModel as sinon.SinonStub).returns(domModel);
    sinon.stub(domModel, 'nodeForId').returns(node);
    computedStyleModel.node = node;
    const stylesSidebarPane = new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel);
    renderElementIntoDOM(stylesSidebarPane);

    let ruleAdded = false;
    connection.setSuccessHandler('CSS.getComputedStyleForNode',
                                 () => ({computedStyle: [], extraFields: {isAppearanceBase: false}}));
    connection.setSuccessHandler('CSS.getBackgroundColors', () => ({}));
    connection.setSuccessHandler('CSS.getMatchedStylesForNode',
                                 () => ({
                                   matchedCSSRules: ruleAdded ? [baseRule, addedRuleMatch] : [baseRule],
                                 }));
    connection.setSuccessHandler('CSS.addRule', () => {
      ruleAdded = true;
      return {rule: addedRuleMatch.rule};
    });
    connection.setSuccessHandler('DOM.undo', () => {
      ruleAdded = false;
      cssModel.fireStyleSheetChanged(styleSheetId);
      return {};
    });
    connection.setSuccessHandler('DOM.redo', () => {
      ruleAdded = true;
      cssModel.fireStyleSheetChanged(styleSheetId);
      return {};
    });

    stylesSidebarPane.requestUpdate();
    await stylesSidebarPane.updateComplete;
    assert.lengthOf(stylesSidebarPane.allSections(), 1);

    const header = cssModel.styleSheetHeaderForId(styleSheetId)!;
    const insertRange = new TextUtils.TextRange.TextRange(1, 0, 1, 0);
    const blankSection = new Elements.StylePropertiesSection.BlankStylePropertiesSection(
        stylesSidebarPane, matchedStyles, 'div', header, insertRange, matchedStyles.nodeStyles()[0], 1);
    stylesSidebarPane.sectionBlocks[0].sections.push(blankSection);
    const selectorCommitted = expectCall(stubSelectorCommitted(blankSection));
    blankSection.editingSelectorCommitted(blankSection.element, '.undo-rule', 'div', undefined, '');
    await selectorCommitted;
    assert.lengthOf(stylesSidebarPane.allSections(), 2);

    await SDK.DOMModel.DOMModelUndoStack.instance().undo();
    await stylesSidebarPane.updateComplete;
    assert.lengthOf(stylesSidebarPane.allSections(), 1);
    assert.strictEqual(stylesSidebarPane.allSections()[0].headerText(), 'div');

    await SDK.DOMModel.DOMModelUndoStack.instance().redo();
    await stylesSidebarPane.updateComplete;
    assert.lengthOf(stylesSidebarPane.allSections(), 2);
    assert.strictEqual(stylesSidebarPane.allSections()[0].headerText(), '.undo-rule');
    assert.strictEqual(stylesSidebarPane.allSections()[1].headerText(), 'div');
  });

  it('does not throw or crash when undoing addNewRule after node refresh', async () => {
    const target = createTarget({connection});
    const domModel = target.model(SDK.DOMModel.DOMModel)!;
    const cssModel = target.model(SDK.CSSModel.CSSModel)!;
    await cssModel.resumeModel();
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const selectorRange = {startLine: 0, startColumn: 0, endLine: 0, endColumn: 3};
    const styleRange = {startLine: 0, startColumn: 4, endLine: 0, endColumn: 10};
    const baseRule: Protocol.CSS.RuleMatch = {
      rule: {
        selectorList: {selectors: [{text: 'div', range: selectorRange}], text: 'div'},
        origin,
        styleSheetId,
        style: {cssProperties: [], shorthandEntries: [], styleSheetId, range: styleRange},
      },
      matchingSelectors: [0],
    };
    const matchedStyles = await getMatchedStylesWithStylesheet({
      cssModel,
      origin,
      styleSheetId,
      isMutable: true,
      matchedPayload: [baseRule],
      connection,
    });
    const node = matchedStyles.node();
    (node.domModel as sinon.SinonStub).returns(domModel);
    sinon.stub(domModel, 'nodeForId').returns(node);
    computedStyleModel.node = node;
    const stylesSidebarPane = new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel);
    renderElementIntoDOM(stylesSidebarPane);
    connection.setSuccessHandler('CSS.getComputedStyleForNode',
                                 () => ({computedStyle: [], extraFields: {isAppearanceBase: false}}));
    connection.setSuccessHandler('CSS.getBackgroundColors', () => ({}));
    connection.setSuccessHandler('CSS.getMatchedStylesForNode', () => ({matchedCSSRules: [baseRule]}));
    const addedRuleSelectorRange = {startLine: 1, startColumn: 0, endLine: 1, endColumn: 10};
    const addedRuleStyleRange = {startLine: 1, startColumn: 11, endLine: 1, endColumn: 20};
    connection.setSuccessHandler(
        'CSS.addRule',
        () => ({
          rule: {
            selectorList: {selectors: [{text: '.no-crash', range: addedRuleSelectorRange}], text: '.no-crash'},
            origin,
            styleSheetId,
            style: {cssProperties: [], shorthandEntries: [], styleSheetId, range: addedRuleStyleRange},
          },
        }));
    connection.setSuccessHandler('DOM.undo', () => {
      cssModel.fireStyleSheetChanged(styleSheetId);
      return {};
    });

    stylesSidebarPane.requestUpdate();
    await stylesSidebarPane.updateComplete;
    assert.lengthOf(stylesSidebarPane.allSections(), 1);

    const header = cssModel.styleSheetHeaderForId(styleSheetId)!;
    const insertRange = new TextUtils.TextRange.TextRange(1, 0, 1, 0);
    const blankSection = new Elements.StylePropertiesSection.BlankStylePropertiesSection(
        stylesSidebarPane, matchedStyles, 'div', header, insertRange, matchedStyles.nodeStyles()[0], 1);
    const selectorCommitted = expectCall(stubSelectorCommitted(blankSection));
    blankSection.editingSelectorCommitted(blankSection.element, '.no-crash', 'div', undefined, '');
    await selectorCommitted;

    sinon.stub(stylesSidebarPane, 'node').returns(null);
    await SDK.DOMModel.DOMModelUndoStack.instance().undo();
    await stylesSidebarPane.updateComplete;
    assert.lengthOf(stylesSidebarPane.allSections(), 0);
  });

  it('renders SVG <style> rule and Attributes Style sections for an SVG element without crashing', async () => {
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel)!;
    const stylesSidebarPane = new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel);
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = 'svg-sheet' as Protocol.DOM.StyleSheetId;
    const range = {startLine: 5, startColumn: 0, endLine: 5, endColumn: 16};
    const matchedStyles = await getMatchedStylesWithStylesheet({
      cssModel,
      origin,
      styleSheetId,
      sourceURL: 'http://example.com/svg-style.xhtml',
      attributesPayload: {
        cssProperties: [{name: 'width', value: '100px'}],
        shorthandEntries: [],
      },
      matchedPayload: [{
        rule: {
          selectorList: {selectors: [{text: 'rect', range}], text: 'rect'},
          origin,
          styleSheetId,
          style: {
            cssProperties: [{name: 'fill', value: 'red', text: 'fill: red;', range}],
            shorthandEntries: [],
            styleSheetId,
            range,
          },
        },
        matchingSelectors: [0],
      }],
      connection,
    });
    (matchedStyles.node().nodeNameInCorrectCase as sinon.SinonStub).returns('svg:rect');
    const styles = matchedStyles.nodeStyles();
    const linkifier = sinon.createStubInstance(Components.Linkifier.Linkifier);
    Elements.StylePropertiesSection.StylePropertiesSection.createRuleOriginNode(matchedStyles, linkifier,
                                                                                styles[0].parentRule);
    sinon.assert.calledOnce(linkifier.linkifyCSSLocation);
    assert.strictEqual(linkifier.linkifyCSSLocation.firstCall.args[0].lineNumber, 5);

    const svgRuleSection = new Elements.StylePropertiesSection.StylePropertiesSection(stylesSidebarPane, matchedStyles,
                                                                                      styles[0], 0, null, null, null);
    const attrSection = new Elements.StylePropertiesSection.StylePropertiesSection(stylesSidebarPane, matchedStyles,
                                                                                   styles[1], 1, null, null, null);

    assert.strictEqual(svgRuleSection.headerText(), 'rect');
    assert.strictEqual(attrSection.headerText(), 'svg:rect[Attributes Style]');
  });

  describe('KeyframePropertiesSection', () => {
    const styleSheetId = 'keyframes-sheet' as Protocol.DOM.StyleSheetId;
    const keyRange = {startLine: 1, startColumn: 4, endLine: 1, endColumn: 6};

    async function createKeyframeSection() {
      const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel);
      assert.exists(cssModel);
      const {changeTracker, node} = createChangeTrackingSetup(cssModel);
      const origin = Protocol.CSS.StyleSheetOrigin.Regular;
      const matchedStyles = await getMatchedStylesWithStylesheet({
        cssModel,
        node,
        origin,
        styleSheetId,
        isMutable: true,
        connection,
        animationsPayload: [{
          animationName: {text: 'animName'},
          keyframes: [{
            origin,
            styleSheetId,
            keyText: {text: '0%', range: keyRange},
            style: {
              styleSheetId,
              range: {startLine: 1, startColumn: 9, endLine: 1, endColumn: 21},
              cssProperties: [{name: 'color', value: 'red'}],
              shorthandEntries: [],
            },
          }],
        }],
      });
      connection.setSuccessHandler('CSS.getStyleSheetText',
                                   () => ({text: '@keyframes animName {\n    0% { color: red; }\n}'}));
      const markUndoableStateStub = sinon.stub().returns({});
      connection.setSuccessHandler('DOM.markUndoableState', markUndoableStateStub);
      const undoStub = sinon.stub().returns({});
      connection.setSuccessHandler('DOM.undo', undoStub);
      const redoStub = sinon.stub().returns({});
      connection.setSuccessHandler('DOM.redo', redoStub);
      const setKeyframeKeyStub = sinon.stub().callsFake((params: Protocol.CSS.SetKeyframeKeyRequest) => {
        if (params.keyText.includes('/*')) {
          return {error: {message: 'Selector or media text is not valid.', code: -32000}};
        }
        return {
          result: {
            keyText: {
              text: params.keyText,
              range: {
                startLine: params.range.startLine,
                startColumn: params.range.startColumn,
                endLine: params.range.startLine,
                endColumn: params.range.startColumn + params.keyText.length,
              },
            },
          },
        };
      });
      connection.setHandler('CSS.setKeyframeKey', setKeyframeKeyStub);
      SDK.DOMModel.DOMModelUndoStack.instance();

      const keyframesRule = matchedStyles.keyframes()[0];
      assert.exists(keyframesRule);
      const stylesSidebarPane = new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel, changeTracker);
      const section = new Elements.StylePropertiesSection.KeyframePropertiesSection(
          stylesSidebarPane, matchedStyles, keyframesRule.keyframes()[0].style, 0);
      // The Styles pane forwards style sheet edits to its sections.
      cssModel.addEventListener(SDK.CSSModel.Events.StyleSheetChanged, event => {
        if (event.data.edit) {
          section.styleSheetEdited(event.data.edit);
        }
      });
      const refreshUpdateSpy = sinon.spy(stylesSidebarPane, 'refreshUpdate');
      let commitHandler: ((element: Element, newText: string, oldText: string, context: unknown,
                           moveDirection: string) => void)|undefined;
      sinon.stub(UI.InplaceEditor.InplaceEditor, 'startEditing').callsFake((_element, config) => {
        commitHandler = config.commitHandler as typeof commitHandler;
        return {cancel: () => {}, commit: () => {}};
      });
      // The section renders a new key element when editing ends.
      function selectorElement(): HTMLElement {
        const element = section.element.querySelector('.keyframe-key');
        assert.instanceOf(element, HTMLElement);
        return element;
      }
      const selectorCommittedStub = stubSelectorCommitted(section);

      // Starts editing the key in the section header and commits `newText` like the in-place editor does on Enter.
      async function editKey(newText: string): Promise<void> {
        const editedElement = selectorElement();
        section.startEditingSelector();
        assert.exists(commitHandler);
        const oldText = editedElement.textContent ?? '';
        editedElement.textContent = newText;
        const selectorCommitted = expectCall(selectorCommittedStub, {callCount: selectorCommittedStub.callCount + 1});
        commitHandler(editedElement, newText, oldText, undefined, '');
        await selectorCommitted;
      }

      return {
        section,
        selectorElement,
        editKey,
        setKeyframeKeyStub,
        markUndoableStateStub,
        undoStub,
        redoStub,
        refreshUpdateSpy,
        changeTracker,
      };
    }

    it('commits a new keyframe key through CSS.setKeyframeKey and renders it in the header', async () => {
      const {
        section,
        selectorElement,
        editKey,
        setKeyframeKeyStub,
        markUndoableStateStub,
        refreshUpdateSpy,
        changeTracker,
      } = await createKeyframeSection();
      assert.strictEqual(selectorElement().textContent, '0%');

      await editKey('1%');

      sinon.assert.calledOnce(setKeyframeKeyStub);
      assert.deepEqual(setKeyframeKeyStub.firstCall.args[0], {styleSheetId, range: keyRange, keyText: '1%'});
      sinon.assert.calledOnce(markUndoableStateStub);
      sinon.assert.calledOnceWithExactly(refreshUpdateSpy, section);
      assert.strictEqual(section.headerText(), '1%');
      assert.strictEqual(selectorElement().textContent, '1%');
      sinon.assert.calledOnceWithExactly(
          changeTracker.trackChange,
          'Changed keyframe key from "0%" to "1%"',
          sinon.match.object,
      );
    });

    it('supports undo and redo of a keyframe key edit', async () => {
      const {editKey, markUndoableStateStub, undoStub, redoStub} = await createKeyframeSection();

      await editKey('1%');
      sinon.assert.calledOnce(markUndoableStateStub);

      const undoStack = SDK.DOMModel.DOMModelUndoStack.instance();
      await undoStack.undo();
      sinon.assert.calledOnce(undoStub);
      await undoStack.redo();
      sinon.assert.calledOnce(redoStub);
    });

    it('restores the previous key in the header when the new key is invalid', async () => {
      const {
        section,
        selectorElement,
        editKey,
        setKeyframeKeyStub,
        markUndoableStateStub,
        refreshUpdateSpy,
        changeTracker,
      } = await createKeyframeSection();

      await editKey('1%');
      refreshUpdateSpy.resetHistory();
      markUndoableStateStub.resetHistory();
      changeTracker.trackChange.resetHistory();

      await editKey('1% /*');

      sinon.assert.calledTwice(setKeyframeKeyStub);
      assert.strictEqual(setKeyframeKeyStub.secondCall.args[0].keyText, '1% /*');
      sinon.assert.notCalled(markUndoableStateStub);
      sinon.assert.notCalled(refreshUpdateSpy);
      sinon.assert.notCalled(changeTracker.trackChange);
      assert.strictEqual(section.headerText(), '1%');
      assert.strictEqual(selectorElement().textContent, '1%');
    });
  });

  it('matches untruncated stylesheet filename in updateFilter when Linkifier truncates link text', async () => {
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel);
    assert.exists(cssModel);
    const stylesSidebarPane = new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel);
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const range = {startLine: 0, startColumn: 0, endLine: 0, endColumn: 10};
    const header = {
      sourceURL: 'https://example.com/very-long-stylesheet-filename-for-search.css',
      isMutable: true,
      hasSourceURL: true,
      length: 10,
      ...range,
    };
    const matchedPayload: Protocol.CSS.RuleMatch[] = [{
      rule: {
        selectorList: {selectors: [{text: 'div'}], text: 'div'},
        origin,
        styleSheetId,
        style: {cssProperties: [{name: 'color', value: 'red'}], shorthandEntries: [], range},
      },
      matchingSelectors: [0],
    }];

    const matchedStyles =
        await getMatchedStylesWithStylesheet({cssModel, origin, styleSheetId, ...header, matchedPayload, connection});
    const declaration = matchedStyles.nodeStyles()[0];
    assert.exists(declaration);

    const section = new Elements.StylePropertiesSection.StylePropertiesSection(stylesSidebarPane, matchedStyles,
                                                                               declaration, 0, null, null, null);
    const block = new Elements.StylesSidebarPane.SectionBlock(null);
    block.sections = [section];
    stylesSidebarPane.sectionBlocks = [block];

    // Apply the filter before LiveLocations resolve so the initial pass hides the section
    // and the coalesced LIVE_LOCATION_UPDATED listener re-evaluates it once links settle.
    const filterRegexStub = sinon.stub(stylesSidebarPane, 'filterRegex');
    filterRegexStub.returns(/very-long-stylesheet-filename/i);
    assert.isFalse(section.updateFilter());
    assert.isTrue(section.isHidden());

    const updateFilterSpy = sinon.spy(section, 'updateFilter');
    await Bindings.CSSWorkspaceBinding.CSSWorkspaceBinding.instance().pendingLiveLocationChangesPromise();

    sinon.assert.calledOnce(updateFilterSpy);
    assert.isNotNull(section.element.querySelector('.devtools-link-ellipsis'));
    assert.notInclude(section.element.deepTextContent(), 'very-long-stylesheet-filename');
    assert.isFalse(section.isHidden());

    filterRegexStub.returns(/non-existent-stylesheet/i);
    assert.isFalse(section.updateFilter());
    assert.isTrue(section.isHidden());
  });

  it('does not start editing selector on FunctionRuleSection, AtRuleSection, or PositionTryRuleSection', async () => {
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel);
    assert.exists(cssModel);
    const stylesSidebarPane = new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel);
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const range = {startLine: 0, startColumn: 0, endLine: 0, endColumn: 10};
    const functionRules: Protocol.CSS.CSSFunctionRule[] = [{
      name: {text: '--my-func', range},
      origin,
      styleSheetId,
      parameters: [{name: '--param', type: '*'}],
      children: [{
        style: {
          styleSheetId,
          range,
          cssProperties: [{name: 'result', value: 'var(--param)'}],
          shorthandEntries: [],
        },
      }],
    }];
    const atRules: Protocol.CSS.CSSAtRule[] = [{
      type: Protocol.CSS.CSSAtRuleType.FontPaletteValues,
      name: {text: '--my-palette', range},
      origin,
      styleSheetId,
      style: {
        styleSheetId,
        range,
        cssProperties: [{name: 'font-family', value: 'Bixa'}],
        shorthandEntries: [],
      },
    }];
    const positionTryRules: Protocol.CSS.CSSPositionTryRule[] = [{
      name: {text: '--my-try', range},
      origin,
      styleSheetId,
      style: {
        styleSheetId,
        range,
        cssProperties: [{name: 'top', value: '10px'}],
        shorthandEntries: [],
      },
      active: true,
    }];
    const matchedStyles = await getMatchedStylesWithStylesheet(
        {cssModel, origin, styleSheetId, ...range, functionRules, atRules, positionTryRules, connection});
    const functionRule = matchedStyles.functionRules()[0];
    const atRule = matchedStyles.atRules()[0];
    const positionTryRule = matchedStyles.positionTryRules()[0];
    assert.exists(functionRule);
    assert.exists(atRule);
    assert.exists(positionTryRule);

    const functionSection = new Elements.StylePropertiesSection.FunctionRuleSection(
        stylesSidebarPane, matchedStyles, functionRule.style, functionRule.children(), 0,
        functionRule.nameWithParameters(), true);
    const atRuleSection =
        new Elements.StylePropertiesSection.AtRuleSection(stylesSidebarPane, matchedStyles, atRule.style, 1, true);
    const positionTrySection = new Elements.StylePropertiesSection.PositionTryRuleSection(
        stylesSidebarPane, matchedStyles, positionTryRule.style, 2, true);

    assert.isFalse(functionSection.isHeaderEditable());
    assert.isFalse(atRuleSection.isHeaderEditable());
    assert.isFalse(positionTrySection.isHeaderEditable());

    const startEditingStub = sinon.stub(UI.InplaceEditor.InplaceEditor, 'startEditing');

    for (const [section, selectorClass] of [[functionSection, '.function-key'],
                                            [atRuleSection, '.font-palette-values-key'],
                                            [positionTrySection, '.position-try-values-key']] as const) {
      const selectorElement = section.element.querySelector(selectorClass) as HTMLElement;
      assert.exists(selectorElement);
      selectorElement.click();
      sinon.assert.notCalled(startEditingStub);
      assert.isFalse(stylesSidebarPane.isEditingStyle);

      section.startEditingSelector();
      sinon.assert.notCalled(startEditingStub);
      assert.isFalse(stylesSidebarPane.isEditingStyle);
    }
  });

  describe('keyboard navigation with non-editable headers', () => {
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const range = {startLine: 0, startColumn: 0, endLine: 0, endColumn: 10};

    function cancelEditing(treeElement: Elements.StylePropertyTreeElement.StylePropertyTreeElement): void {
      treeElement.nameElement?.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));
    }

    async function createFunctionSection(children: Protocol.CSS.CSSFunctionNode[]): Promise<{
      stylesSidebarPane: Elements.StylesSidebarPane.StylesSidebarPane,
      section: Elements.StylePropertiesSection.FunctionRuleSection,
    }> {
      const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel);
      assert.exists(cssModel);
      const stylesSidebarPane = new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel);
      const functionRules: Protocol.CSS.CSSFunctionRule[] = [{
        name: {text: '--my-func', range},
        origin,
        styleSheetId,
        parameters: [],
        children,
      }];
      const matchedStyles =
          await getMatchedStylesWithStylesheet({cssModel, origin, styleSheetId, functionRules, connection});
      const functionRule = matchedStyles.functionRules()[0];
      assert.exists(functionRule);
      const section = new Elements.StylePropertiesSection.FunctionRuleSection(
          stylesSidebarPane, matchedStyles, functionRule.style, functionRule.children(), 0,
          functionRule.nameWithParameters(), true);
      renderElementIntoDOM(section.element);
      return {stylesSidebarPane, section};
    }

    it('edits the first declaration on Enter when a @function body starts with a condition block', async () => {
      const {stylesSidebarPane, section} = await createFunctionSection([{
        condition: {
          media: {text: '(width > 0px)', source: Protocol.CSS.CSSMediaSource.MediaRule, styleSheetId},
          conditionText: '(width > 0px)',
          children: [{
            style: {styleSheetId, range, cssProperties: [{name: 'result', value: '1px', range}], shorthandEntries: []},
          }],
        },
      }]);
      const conditionElement = section.propertiesTreeOutline.firstChild();
      assert.exists(conditionElement);
      assert.notInstanceOf(conditionElement, Elements.StylePropertyTreeElement.StylePropertyTreeElement);
      const declaration = conditionElement.firstChild();
      assert.instanceOf(declaration, Elements.StylePropertyTreeElement.StylePropertyTreeElement);
      const addBlankSpy = sinon.spy(section, 'addNewBlankProperty');

      section.element.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter'}));

      assert.isTrue(stylesSidebarPane.isEditingStyle);
      assert.isTrue(UI.UIUtils.isBeingEdited(declaration.nameElement));
      sinon.assert.notCalled(addBlankSpy);
      cancelEditing(declaration);
    });

    it('does not add a blank property on Enter in a @function without declarations', async () => {
      const {stylesSidebarPane, section} = await createFunctionSection([]);
      const addBlankSpy = sinon.spy(section, 'addNewBlankProperty');

      section.element.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter'}));

      sinon.assert.notCalled(addBlankSpy);
      assert.isFalse(stylesSidebarPane.isEditingStyle);
      assert.strictEqual(section.propertiesTreeOutline.rootElement().childCount(), 0);
    });

    it('moves to the previous section on Shift+Tab from the first declaration', async () => {
      const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel);
      assert.exists(cssModel);
      const stylesSidebarPane = new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel);
      const style = {styleSheetId, range, cssProperties: [{name: 'top', value: '10px', range}], shorthandEntries: []};
      const positionTryRules: Protocol.CSS.CSSPositionTryRule[] = [
        {name: {text: '--first', range}, origin, styleSheetId, style, active: true},
        {name: {text: '--second', range}, origin, styleSheetId, style, active: true},
      ];
      const matchedStyles =
          await getMatchedStylesWithStylesheet({cssModel, origin, styleSheetId, positionTryRules, connection});
      const [firstSection, secondSection] = matchedStyles.positionTryRules().map(
          (rule, index) => new Elements.StylePropertiesSection.PositionTryRuleSection(stylesSidebarPane, matchedStyles,
                                                                                      rule.style, index, true));
      const container = document.createElement('div');
      container.append(firstSection.element, secondSection.element);
      renderElementIntoDOM(container);
      const declaration = secondSection.propertiesTreeOutline.firstChild();
      assert.instanceOf(declaration, Elements.StylePropertyTreeElement.StylePropertyTreeElement);
      const startEditingStub = sinon.stub(UI.InplaceEditor.InplaceEditor, 'startEditing');
      const addBlankSpy = sinon.spy(firstSection, 'addNewBlankProperty');

      declaration.startEditingName();
      assert.isTrue(UI.UIUtils.isBeingEdited(declaration.nameElement));
      declaration.nameElement?.dispatchEvent(new KeyboardEvent('keydown', {key: 'Tab', shiftKey: true, bubbles: true}));

      // The header is not editable, so the editor moves on to the previous section.
      sinon.assert.notCalled(startEditingStub);
      sinon.assert.calledOnce(addBlankSpy);
      const newProperty = addBlankSpy.firstCall.returnValue;
      assert.isTrue(UI.UIUtils.isBeingEdited(newProperty.nameElement));
      assert.isTrue(stylesSidebarPane.isEditingStyle);
      cancelEditing(newProperty);
    });
  });

  it('only renders the insert style rule below button for style rule sections', async () => {
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel);
    assert.exists(cssModel);
    const stylesSidebarPane = new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel);
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const range = {startLine: 0, startColumn: 0, endLine: 0, endColumn: 10};
    const matchedStyles = await getMatchedStylesWithStylesheet({
      cssModel,
      origin,
      styleSheetId,
      matchedPayload: [{
        rule: {
          selectorList: {selectors: [{text: 'div'}], text: 'div'},
          origin,
          styleSheetId,
          style: {cssProperties: [{name: 'color', value: 'red'}], shorthandEntries: [], range},
        },
        matchingSelectors: [0],
      }],
      functionRules: [{
        name: {text: '--my-fn', range},
        origin,
        styleSheetId,
        parameters: [],
        children: [{
          style: {
            styleSheetId,
            range,
            cssProperties: [{name: 'result', value: '1px', range}],
            shorthandEntries: [],
            cssText: 'result: 1px;',
          },
        }],
      }],
      connection,
    });

    const styleSection = new Elements.StylePropertiesSection.StylePropertiesSection(
        stylesSidebarPane, matchedStyles, matchedStyles.nodeStyles()[0], 0, null, null, null);
    assert.exists(styleSection.element.querySelector('.new-rule-toolbar'));

    const functionRule = matchedStyles.functionRules()[0];
    assert.exists(functionRule);
    const functionSection = new Elements.StylePropertiesSection.FunctionRuleSection(
        stylesSidebarPane, matchedStyles, functionRule.style, functionRule.children(), 0,
        functionRule.nameWithParameters(), true);
    assert.isNull(functionSection.element.querySelector('.new-rule-toolbar'));
  });

  it('reconciles CSSVariableValueView child widget across CSSQuery updates', async () => {
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel);
    assert.exists(cssModel);
    const stylesSidebarPane = new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel);
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const range = {startLine: 0, startColumn: 0, endLine: 0, endColumn: 10};
    const containerNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    containerNode.id = 2 as Protocol.DOM.NodeId;
    containerNode.domModel.returns(cssModel.domModel());
    sinon.stub(cssModel.domModel(), 'getContainerForNode').resolves(containerNode);

    const matchedStyles = await getMatchedStylesWithStylesheet({
      cssModel,
      origin,
      styleSheetId,
      matchedPayload: [{
        rule: {
          containerQueries: [{text: 'style(--foo: bar)', conditionText: 'style(--foo: bar)', styleSheetId}],
          ruleTypes: [Protocol.CSS.CSSRuleType.ContainerRule],
          selectorList: {selectors: [{text: 'div'}], text: 'div'},
          origin,
          styleSheetId,
          style: {
            cssProperties: [{name: '--foo', value: 'bar'}, {name: 'color', value: 'red'}],
            shorthandEntries: [],
            range,
          },
        },
        matchingSelectors: [0],
      }],
      connection,
    });

    const section = new Elements.StylePropertiesSection.StylePropertiesSection(
        stylesSidebarPane, matchedStyles, matchedStyles.nodeStyles()[0], 0, null, null, null);
    renderElementIntoDOM(section.element);
    await raf();
    await UI.Widget.Widget.allUpdatesComplete;

    const queryElement = section.element.querySelector('.css-query');
    assert.exists(queryElement);
    const queryWidget = UI.Widget.Widget.get(queryElement);
    assert.exists(queryWidget);
    assert.instanceOf(queryWidget, ElementsComponents.CSSQuery.CSSQuery);

    const firstPopoverElement = queryWidget.contentElement.querySelector('devtools-tooltip .css-variable-value-view');
    assert.exists(firstPopoverElement);
    const firstPopover = UI.Widget.Widget.get(firstPopoverElement);
    assert.exists(firstPopover);
    assert.instanceOf(firstPopover, ElementsComponents.CSSVariableValueView.CSSVariableValueView);

    void queryWidget.performUpdate();
    await UI.Widget.Widget.allUpdatesComplete;

    const secondPopoverElement = queryWidget.contentElement.querySelector('devtools-tooltip .css-variable-value-view');
    assert.exists(secondPopoverElement);
    const secondPopover = UI.Widget.Widget.get(secondPopoverElement);
    assert.strictEqual(secondPopover, firstPopover,
                       'Expected CSSQuery to reconcile existing CSSVariableValueView widget instance across updates');
    assert.isTrue(firstPopover.element.isConnected);
    assert.deepEqual(queryWidget.children(), [firstPopover]);
  });

  describe('view', () => {
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const range = {startLine: 0, startColumn: 0, endLine: 0, endColumn: 10};

    async function createSection({view, filterRegex, rule}: {
      view?: Elements.StylePropertiesSection.View,
      filterRegex?: RegExp,
      rule?: Partial<Protocol.CSS.CSSRule>,
    } = {}) {
      const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel);
      assert.exists(cssModel);
      const stylesSidebarPane = new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel);
      if (filterRegex) {
        sinon.stub(stylesSidebarPane, 'filterRegex').returns(filterRegex);
      }
      const matchedStyles = await getMatchedStylesWithStylesheet({
        cssModel,
        origin,
        styleSheetId,
        ...range,
        matchedPayload: [{
          rule: {
            selectorList: {selectors: [{text: '.foo'}, {text: '.bar'}], text: '.foo, .bar'},
            origin,
            styleSheetId,
            style: {styleSheetId, cssProperties: [{name: 'color', value: 'red', range}], shorthandEntries: [], range},
            ...rule,
          },
          matchingSelectors: [1],
        }],
        connection,
      });
      const section = new Elements.StylePropertiesSection.StylePropertiesSection(
          stylesSidebarPane, matchedStyles, matchedStyles.nodeStyles()[0], 0, null, null, null, undefined, view);
      return {section, stylesSidebarPane};
    }

    function createViewInput(overrides: Partial<Elements.StylePropertiesSection.ViewInput> = {}):
        Elements.StylePropertiesSection.ViewInput {
      return {
        ariaLabel: '.foo, css selector',
        navigable: true,
        editable: true,
        inactive: false,
        hovered: false,
        collapsible: false,
        collapsed: false,
        visible: true,
        blank: false,
        onKeyDown: () => false,
        onCopySelector: () => {},
        onCopyRule: () => {},
        onCopyAllDeclarations: () => {},
        onMouseDown: () => {},
        onSectionClick: () => 'none',
        onMouseMove: () => {},
        onMouseLeave: () => {},
        ruleOrigin: nothing,
        ancestorRulesKey: 0,
        queryContainers: [],
        ancestorRules: [],
        indent: '  ',
        nestingLevel: 0,
        hasHeaderText: true,
        hasRule: true,
        isImplicitNestedRule: false,
        selectorClass: 'selector',
        selectorKey: 0,
        selectorText: '.foo',
        selectors: null,
        propertiesId: 'props-1',
        noAffect: false,
        showAllText: null,
        showNewRuleButton: true,
        onToggleCollapsed: () => {},
        onSelectorMouseEnter: () => {},
        onSelectorMouseLeave: () => {},
        onSelectorClick: () => false,
        onShowAll: () => {},
        onNewRule: () => {},
        ...overrides,
      };
    }

    it('renders the section structure in DEFAULT_VIEW', () => {
      const target = document.createElement('div');
      const output: Elements.StylePropertiesSection.ViewOutput = {};
      Elements.StylePropertiesSection.DEFAULT_VIEW(createViewInput(), output, target);
      assert.isTrue(target.classList.contains('styles-section'));
      assert.isFalse(target.hidden);
      assert.exists(output.createPropertiesTreeOutline);
      assert.exists(target.querySelector('#props-1'));
      assert.exists(target.querySelector('.selector'));
      assert.exists(target.querySelector('.styles-show-all'));
    });

    it('passes the state of the section to the view', async () => {
      const view = sinon.spy(Elements.StylePropertiesSection.DEFAULT_VIEW);
      const {section} = await createSection({view});

      sinon.assert.called(view);
      const [input, , target] = view.lastCall.args;
      assert.strictEqual(target, section.element);
      assert.strictEqual(input.ariaLabel, '.foo, .bar, css selector');
      assert.strictEqual(input.selectorClass, 'selector');
      assert.isTrue(input.editable);
      assert.isTrue(input.hasHeaderText);
      assert.isTrue(input.hasRule);
      assert.isFalse(input.isImplicitNestedRule);
      assert.isTrue(input.showNewRuleButton);
      assert.isTrue(input.visible);
      assert.isFalse(input.collapsed);
      assert.isNull(input.showAllText);
      assert.deepEqual(input.ancestorRules, []);
      assert.deepEqual(
          input.selectors?.map(({text, matches, filterMatch}) => ({text, matches, filterMatch})),
          [{text: '.foo', matches: false, filterMatch: false}, {text: '.bar', matches: true, filterMatch: false}]);
      assert.strictEqual(section.propertiesTreeOutline.element.id, input.propertiesId);
    });

    it('renders the section element attributes and children in DEFAULT_VIEW', () => {
      const target = document.createElement('div');
      Elements.StylePropertiesSection.DEFAULT_VIEW(
          createViewInput({ariaLabel: '.foo, .bar, css selector', selectorText: '.foo, .bar'}), {}, target);

      assert.isTrue(target.classList.contains('styles-section'));
      assert.isTrue(target.classList.contains('matched-styles'));
      assert.isTrue(target.classList.contains('monospace'));
      assert.isFalse(target.classList.contains('read-only'));
      assert.strictEqual(target.getAttribute('role'), 'listitem');
      assert.strictEqual(target.getAttribute('aria-label'), '.foo, .bar, css selector');
      assert.strictEqual(target.getAttribute('tabindex'), '-1');
      assert.deepEqual([...target.children].map(child => child.classList[0]), [
        'styles-section-subtitle',
        'ancestor-rule-list',
        'style-rule',
        'ancestor-closing-braces',
        'sidebar-pane-section-toolbar',
      ]);
      assert.strictEqual(target.querySelector('.selector-container')?.textContent, '.foo, .bar {');
      assert.strictEqual(target.querySelector('.style-rule > .sidebar-pane-closing-brace')?.textContent, '}');
      assert.isTrue(target.querySelector('#props-1')?.classList.contains('style-properties'));
    });

    it('calls onToggleCollapsed on collapse icon click in DEFAULT_VIEW', () => {
      const target = document.createElement('div');
      const onToggleCollapsed = sinon.spy();
      Elements.StylePropertiesSection.DEFAULT_VIEW(createViewInput({onToggleCollapsed}), {}, target);
      const icon = target.querySelector<HTMLElement>('.section-collapse-icon');
      assert.exists(icon);
      assert.strictEqual(icon.getAttribute('name'), 'triangle-down');
      assert.strictEqual(icon.getAttribute('aria-expanded'), 'true');
      assert.strictEqual(icon.getAttribute('aria-controls'), 'props-1');

      icon.click();
      sinon.assert.calledOnce(onToggleCollapsed);
    });

    it('calls onToggleCollapsed on collapse icon keydown in DEFAULT_VIEW', () => {
      const target = document.createElement('div');
      const onToggleCollapsed = sinon.spy();
      Elements.StylePropertiesSection.DEFAULT_VIEW(createViewInput({onToggleCollapsed}), {}, target);
      const icon = target.querySelector<HTMLElement>('.section-collapse-icon');
      assert.exists(icon);

      icon.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter'}));
      sinon.assert.calledOnce(onToggleCollapsed);
    });

    it('renders the collapsed state in DEFAULT_VIEW', () => {
      const target = document.createElement('div');
      Elements.StylePropertiesSection.DEFAULT_VIEW(createViewInput({collapsed: true}), {}, target);
      const icon = target.querySelector<HTMLElement>('.section-collapse-icon');
      const properties = target.querySelector<HTMLElement>('#props-1');
      assert.exists(icon);
      assert.exists(properties);
      assert.isTrue(target.classList.contains('collapsed'));
      assert.strictEqual(icon.getAttribute('name'), 'triangle-right');
      assert.strictEqual(icon.getAttribute('aria-expanded'), 'false');
      assert.isTrue(properties.hidden);
    });

    it('toggles the collapsed state when the view requests it', async () => {
      const view = sinon.fake();
      const {section} = await createSection({view});
      assert.isFalse(view.lastCall.args[0].collapsed);

      view.lastCall.args[0].onToggleCollapsed();
      assert.isTrue(section.isCollapsed());
      assert.isTrue(view.lastCall.args[0].collapsed);

      view.lastCall.args[0].onToggleCollapsed();
      assert.isFalse(section.isCollapsed());
      assert.isFalse(view.lastCall.args[0].collapsed);
    });

    it('avoids redundant renders when updating collapsed state', async () => {
      const collapseSetting = Common.Settings.Settings.instance().resolve(
          SettingsUI.ElementsSettings.collapseNonContributingCSSRulesSettingDescriptor);
      collapseSetting.set(true);
      const view = sinon.fake();
      const {section, stylesSidebarPane} = await createSection({view});

      view.resetHistory();
      section.updateCollapsedState();
      sinon.assert.notCalled(view);

      // Avoid the selector-matching render to isolate collapsed-state updates.
      stylesSidebarPane.isEditingStyle = true;
      view.resetHistory();
      section.update(false);
      sinon.assert.calledOnce(view);

      view.resetHistory();
      section.setInactive(true);
      sinon.assert.calledOnce(view);
      assert.isTrue(view.lastCall.args[0].inactive);
      assert.isTrue(view.lastCall.args[0].collapsible);
      assert.isTrue(view.lastCall.args[0].collapsed);

      collapseSetting.set(false);
      view.resetHistory();
      section.updateCollapsedState();
      sinon.assert.calledOnce(view);
      assert.isTrue(view.lastCall.args[0].collapsible);
      assert.isFalse(view.lastCall.args[0].collapsed);
    });

    it('hides the section when its block is collapsed', async () => {
      const {section} = await createSection();

      section.setVisible(false);
      assert.isTrue(section.element.hidden);
      section.setVisible(true);
      assert.isFalse(section.element.hidden);
    });

    it('hides the section when the filter does not match it', async () => {
      const {section, stylesSidebarPane} = await createSection();

      const filterRegex = sinon.stub(stylesSidebarPane, 'filterRegex').returns(/no-match/);
      assert.isFalse(section.updateFilter());
      assert.isTrue(section.isHidden());
      assert.isTrue(section.element.hidden);

      filterRegex.returns(null);
      assert.isTrue(section.updateFilter());
      assert.isFalse(section.isHidden());
      assert.isFalse(section.element.hidden);
    });

    it('highlights only the simple selectors that match the filter', async () => {
      const {section} = await createSection({filterRegex: /foo/});

      const simpleSelectors = section.element.querySelectorAll('.selector .simple-selector');
      assert.lengthOf(simpleSelectors, 2);
      assert.isTrue(simpleSelectors[0].classList.contains('filter-match'));
      assert.isFalse(simpleSelectors[1].classList.contains('filter-match'));
      assert.isFalse(simpleSelectors[0].classList.contains('selector-matches'));
      assert.isTrue(simpleSelectors[1].classList.contains('selector-matches'));
    });

    it('does not highlight simple selectors without a filter', async () => {
      const {section} = await createSection();

      const simpleSelectors = section.element.querySelectorAll('.selector .simple-selector');
      assert.lengthOf(simpleSelectors, 2);
      assert.isFalse(simpleSelectors[0].classList.contains('filter-match'));
      assert.isFalse(simpleSelectors[1].classList.contains('filter-match'));
    });

    it('shows the selector as plain text while it is edited', async () => {
      const {section, stylesSidebarPane} = await createSection();
      let editedElement: Element|undefined;
      let cancelHandler: UI.InplaceEditor.CancelHandler<unknown>|undefined;
      sinon.stub(UI.InplaceEditor.InplaceEditor, 'startEditing').callsFake((element, config) => {
        editedElement = element;
        cancelHandler = config.cancelHandler;
        return {cancel: () => {}, commit: () => {}};
      });
      const selectorElement = section.element.querySelector('.selector');
      assert.exists(selectorElement);
      assert.lengthOf(selectorElement.querySelectorAll('.simple-selector'), 2);

      section.startEditingSelector();

      assert.strictEqual(editedElement, selectorElement);
      assert.isTrue(stylesSidebarPane.isEditingStyle);
      assert.strictEqual(selectorElement.textContent, '.foo, .bar');
      assert.lengthOf(selectorElement.querySelectorAll('.simple-selector'), 0);

      assert.exists(cancelHandler);
      cancelHandler(selectorElement, undefined);

      assert.isFalse(stylesSidebarPane.isEditingStyle);
      const newSelectorElement = section.element.querySelector('.selector');
      assert.exists(newSelectorElement);
      assert.notStrictEqual(newSelectorElement, selectorElement);
      assert.lengthOf(newSelectorElement.querySelectorAll('.simple-selector'), 2);
    });

    it('calls onNewRule when the insert style rule below button is clicked in DEFAULT_VIEW', () => {
      const target = document.createElement('div');
      const onNewRule = sinon.spy();
      Elements.StylePropertiesSection.DEFAULT_VIEW(createViewInput({showNewRuleButton: true, onNewRule}), {}, target);
      const button = target.querySelector<HTMLElement>('.new-rule-toolbar devtools-button');
      assert.exists(button);
      assert.strictEqual(button.getAttribute('accessibleLabel'), 'Insert style rule below');

      button.click();

      sinon.assert.calledOnce(onNewRule);
    });

    it('adds a blank section when the view requests a new rule', async () => {
      const view = sinon.fake();
      const {section, stylesSidebarPane} = await createSection({view});
      const addBlankSection = sinon.stub(stylesSidebarPane, 'addBlankSection');

      view.lastCall.args[0].onNewRule();

      sinon.assert.calledOnceWithExactly(addBlankSection, section, sinon.match.object, sinon.match.object);
    });

    it('passes ancestor rules in outer-to-inner order with nesting level to the view', async () => {
      Common.Settings.Settings.instance().resolve(SDK.SDKSettings.textEditorIndentSettingDescriptor).set('  ');
      const view = sinon.fake<Parameters<Elements.StylePropertiesSection.View>, void>();
      await createSection({
        rule: {
          media: [{text: '(min-width: 100px)', source: Protocol.CSS.CSSMediaSource.MediaRule}],
          supports: [{text: '(display: grid)', active: true}],
          ruleTypes: [Protocol.CSS.CSSRuleType.MediaRule, Protocol.CSS.CSSRuleType.SupportsRule],
        },
        view,
      });

      const [lastInput] = view.lastCall.args;
      assert.strictEqual(lastInput.indent, '  ');
      assert.strictEqual(lastInput.nestingLevel, 2);
      assert.deepEqual(lastInput.ancestorRules.map(
                           rule => rule.type === 'query' ? [rule.data.queryPrefix, rule.data.queryText] : []),
                       [['@supports', '(display: grid)'], ['@media', '(min-width: 100px)']]);
    });

    it('renders ancestor rules with indentation and closing braces in DEFAULT_VIEW', () => {
      const target = document.createElement('div');
      Elements.StylePropertiesSection.DEFAULT_VIEW(
          createViewInput({
            indent: '  ',
            nestingLevel: 2,
            selectorText: '.foo, .bar',
            selectors: null,
            ancestorRules: [
              {type: 'query', data: {queryPrefix: '@supports', queryText: '(display: grid)', jslogContext: 'supports'}},
              {
                type: 'query',
                data: {queryPrefix: '@media', queryText: '(min-width: 100px)', jslogContext: 'media-query'},
              },
            ],
          }),
          {}, target);

      const ancestorRules = [...target.querySelectorAll<HTMLElement>('.ancestor-rule-list > devtools-widget')];
      assert.lengthOf(ancestorRules, 2);
      for (const ancestorRule of ancestorRules) {
        assert.instanceOf(UI.Widget.Widget.get(ancestorRule), ElementsComponents.CSSQuery.CSSQuery);
      }
      assert.deepEqual(ancestorRules.map(ancestorRule => ancestorRule.style.paddingLeft), ['0ch', '1ch']);
      assert.deepEqual(ancestorRules.map(ancestorRule => ancestorRule.querySelector('[slot="indent"]')?.textContent),
                       ['', '  ']);

      assert.strictEqual(target.querySelector<HTMLElement>('.style-rule')?.style.paddingLeft, '2ch');
      assert.strictEqual(target.querySelector('.selector-container')?.textContent, '    .foo, .bar {');

      const closingBraces = [...target.querySelectorAll<HTMLElement>('.ancestor-closing-braces > div')];
      assert.deepEqual(closingBraces.map(brace => brace.textContent), ['  }', '}']);
      assert.deepEqual(closingBraces.map(brace => brace.style.paddingLeft), ['1ch', '0ch']);
    });

    it('increments ancestorRulesKey when the style sheet is edited', async () => {
      const view = sinon.fake<Parameters<Elements.StylePropertiesSection.View>, void>();
      const {section} = await createSection({
        rule: {
          media: [{text: '(min-width: 100px)', source: Protocol.CSS.CSSMediaSource.MediaRule}],
          ruleTypes: [Protocol.CSS.CSSRuleType.MediaRule],
        },
        view,
      });
      const initialKey = view.lastCall.args[0].ancestorRulesKey;

      section.styleSheetEdited(
          new SDK.CSSModel.Edit(styleSheetId, new TextUtils.TextRange.TextRange(5, 0, 5, 0), '', null));

      assert.isAbove(view.lastCall.args[0].ancestorRulesKey, initialKey);
    });

    it('recreates ancestor rule widgets when ancestorRulesKey changes in DEFAULT_VIEW', () => {
      const target = document.createElement('div');
      const ancestorRules: Elements.StylePropertiesSection.AncestorRule[] = [
        {type: 'query', data: {queryPrefix: '@media', queryText: '(min-width: 100px)', jslogContext: 'media-query'}},
      ];
      Elements.StylePropertiesSection.DEFAULT_VIEW(createViewInput({ancestorRulesKey: 0, ancestorRules}), {}, target);
      const ancestorRule = target.querySelector('.ancestor-rule-list > devtools-widget');
      assert.exists(ancestorRule);

      Elements.StylePropertiesSection.DEFAULT_VIEW(createViewInput({ancestorRulesKey: 1, ancestorRules}), {}, target);

      const newAncestorRule = target.querySelector('.ancestor-rule-list > devtools-widget');
      assert.exists(newAncestorRule);
      assert.notStrictEqual(newAncestorRule, ancestorRule);
      assert.isFalse(ancestorRule.isConnected);
    });

    it('keeps the widgets of the ancestor rules when the Styles pane detaches its child widgets', async () => {
      const {section} = await createSection({
        rule: {
          media: [{text: '(min-width: 100px)', source: Protocol.CSS.CSSMediaSource.MediaRule}],
          ruleTypes: [Protocol.CSS.CSSRuleType.MediaRule],
        },
      });
      const container = new UI.Widget.Widget();
      container.markAsRoot();
      renderElementIntoDOM(container);
      container.contentElement.append(section.element);
      const ancestorRule = section.element.querySelector('.ancestor-rule-list > devtools-widget');
      assert.exists(ancestorRule);
      const ancestorRuleWidget = UI.Widget.Widget.get(ancestorRule);
      assert.exists(ancestorRuleWidget);
      assert.include(container.children(), ancestorRuleWidget);

      // The Styles pane detaches its child widgets and appends the reused sections again.
      container.detachChildWidgets();
      section.element.remove();
      container.contentElement.append(section.element);

      assert.isTrue(ancestorRule.isConnected);
      assert.isFalse(ancestorRule.classList.contains('hidden'));
      assert.include(container.children(), ancestorRuleWidget);
      container.detach();
    });
  });

  describe('FunctionRuleSection', () => {
    describe('view', () => {
      it('renders a condition block via FUNCTION_CONDITION_VIEW', () => {
        const target = renderElementIntoDOM(document.createElement('div'));
        Elements.StylePropertiesSection.FUNCTION_CONDITION_VIEW({
          condition: {
            type: 'query',
            data: {
              queryPrefix: '@media',
              queryText: '(width > 0px)',
              jslogContext: 'media-query',
            },
          },
          indent: '  ',
          nestingLevel: 1,
        },
                                                                undefined, target);

        const condition = target.querySelector<HTMLElement>('devtools-widget.css-function-inline-block');
        assert.exists(condition);
        const queryWidget = UI.Widget.Widget.get(condition);
        assert.instanceOf(queryWidget, ElementsComponents.CSSQuery.CSSQuery);
        assert.strictEqual(queryWidget.contentElement.querySelector('.query')?.textContent, '@media (width > 0px) {');
        assert.strictEqual(condition.querySelector('[slot="indent"]')?.textContent, '  ');
      });

      it('renders a closing brace via FUNCTION_CONDITION_VIEW', () => {
        const closingBraceTarget = renderElementIntoDOM(document.createElement('div'));
        Elements.StylePropertiesSection.FUNCTION_CONDITION_VIEW({condition: null, indent: '  ', nestingLevel: 1},
                                                                undefined, closingBraceTarget);

        const closingBrace =
            closingBraceTarget.querySelector<HTMLElement>('.css-function-inline-block.sidebar-pane-closing-brace');
        assert.exists(closingBrace);
        assert.strictEqual(closingBrace.querySelector('[slot="indent"]')?.textContent, '  ');
        assert.strictEqual(closingBrace.textContent, '  }');
      });
    });

    it('passes the condition blocks of a @function rule to the condition view', async () => {
      Common.Settings.Settings.instance().resolve(SDK.SDKSettings.textEditorIndentSettingDescriptor).set('  ');
      const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel);
      assert.exists(cssModel);
      const origin = Protocol.CSS.StyleSheetOrigin.Regular;
      const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
      const range = {startLine: 0, startColumn: 0, endLine: 0, endColumn: 10};
      const stylesSidebarPane = new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel);
      const functionRules: Protocol.CSS.CSSFunctionRule[] = [{
        name: {text: '--my-func', range},
        origin,
        styleSheetId,
        parameters: [],
        children: [{
          condition: {
            media: {text: '(width > 0px)', source: Protocol.CSS.CSSMediaSource.MediaRule, styleSheetId},
            conditionText: '(width > 0px)',
            children: [{
              style:
                  {styleSheetId, range, cssProperties: [{name: 'result', value: '1px', range}], shorthandEntries: []},
            }],
          },
        }],
      }];
      const matchedStyles =
          await getMatchedStylesWithStylesheet({cssModel, origin, styleSheetId, functionRules, connection});
      const functionRule = matchedStyles.functionRules()[0];
      assert.exists(functionRule);
      const conditionView = sinon.stub<Parameters<Elements.StylePropertiesSection.FunctionConditionView>>();
      new Elements.StylePropertiesSection.FunctionRuleSection(stylesSidebarPane, matchedStyles, functionRule.style,
                                                              functionRule.children(), 0,
                                                              functionRule.nameWithParameters(), true, conditionView);

      sinon.assert.calledTwice(conditionView);
      assert.strictEqual(conditionView.firstCall.args[0].condition?.data.queryPrefix, '@media');
      assert.strictEqual(conditionView.firstCall.args[0].condition?.data.queryText, '(width > 0px)');
      assert.strictEqual(conditionView.firstCall.args[0].indent, '  ');
      assert.strictEqual(conditionView.firstCall.args[0].nestingLevel, 1);
      assert.isNull(conditionView.secondCall.args[0].condition);
      assert.strictEqual(conditionView.secondCall.args[0].indent, '  ');
      assert.strictEqual(conditionView.secondCall.args[0].nestingLevel, 1);
    });

    async function renderFunctionRuleSection(children: Protocol.CSS.CSSFunctionNode[]):
        Promise<Elements.StylePropertiesSection.FunctionRuleSection> {
      Common.Settings.Settings.instance().resolve(SDK.SDKSettings.textEditorIndentSettingDescriptor).set('  ');
      const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel);
      assert.exists(cssModel);
      const origin = Protocol.CSS.StyleSheetOrigin.Regular;
      const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
      const range = {startLine: 0, startColumn: 0, endLine: 0, endColumn: 10};
      const stylesSidebarPane = new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel);
      const functionRules: Protocol.CSS.CSSFunctionRule[] = [{
        name: {text: '--my-func', range},
        origin,
        styleSheetId,
        parameters: [],
        children,
      }];
      const matchedStyles =
          await getMatchedStylesWithStylesheet({cssModel, origin, styleSheetId, functionRules, connection});
      const functionRule = matchedStyles.functionRules()[0];
      assert.exists(functionRule);
      return new Elements.StylePropertiesSection.FunctionRuleSection(stylesSidebarPane, matchedStyles,
                                                                     functionRule.style, functionRule.children(), 0,
                                                                     functionRule.nameWithParameters(), true);
    }

    it('screenshots a @function rule with a condition block', async () => {
      const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
      const range = {startLine: 0, startColumn: 0, endLine: 0, endColumn: 10};
      const section = await renderFunctionRuleSection([{
        condition: {
          media: {text: '(width > 0px)', source: Protocol.CSS.CSSMediaSource.MediaRule, styleSheetId},
          conditionText: '(width > 0px)',
          children: [{
            style: {styleSheetId, range, cssProperties: [{name: 'result', value: '1px', range}], shorthandEntries: []},
          }],
        },
      }]);
      const container = new UI.Widget.VBox({useShadowDom: true});
      renderElementIntoDOM(container, {width: 320, height: 120});
      Elements.StandaloneStylesContainer.DEFAULT_VIEW({sections: [section]}, undefined, container.contentElement);
      await UI.Widget.Widget.allUpdatesComplete;
      await assertScreenshot('elements/function_rule_section.png');
    });

    it('screenshots a @function rule with nested condition blocks', async () => {
      const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
      const range = {startLine: 0, startColumn: 0, endLine: 0, endColumn: 10};
      const section = await renderFunctionRuleSection([
        {
          style: {styleSheetId, range, cssProperties: [{name: 'result', value: '0px', range}], shorthandEntries: []},
        },
        {
          condition: {
            media: {text: '(width > 0px)', source: Protocol.CSS.CSSMediaSource.MediaRule, styleSheetId},
            conditionText: '(width > 0px)',
            children: [{
              condition: {
                supports: {text: '(display: grid)', active: true, styleSheetId},
                conditionText: '(display: grid)',
                children: [{
                  style: {
                    styleSheetId,
                    range,
                    cssProperties: [{name: 'result', value: '2px', range}],
                    shorthandEntries: [],
                  },
                }],
              },
            }],
          },
        },
      ]);
      const container = new UI.Widget.VBox({useShadowDom: true});
      renderElementIntoDOM(container, {width: 320, height: 160});
      Elements.StandaloneStylesContainer.DEFAULT_VIEW({sections: [section]}, undefined, container.contentElement);
      await UI.Widget.Widget.allUpdatesComplete;
      await assertScreenshot('elements/function_rule_section_nested.png');
    });
  });

  it('opens specificity tooltip on hover after re-rendering selectors on a connected section', async () => {
    const clock = sinon.useFakeTimers();
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel);
    assert.exists(cssModel);
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const range = {startLine: 0, startColumn: 0, endLine: 0, endColumn: 6};
    const matchedStyles = await getMatchedStylesWithStylesheet({
      cssModel,
      origin,
      styleSheetId,
      ...range,
      matchedPayload: [{
        rule: {
          selectorList: {
            selectors: [{text: '.child', specificity: {a: 0, b: 1, c: 0}}],
            text: '.child',
          },
          origin,
          styleSheetId,
          style: {styleSheetId, cssProperties: [{name: 'color', value: 'red', range}], shorthandEntries: [], range},
        },
        matchingSelectors: [0],
      }],
      connection,
    });

    const section = new Elements.StylePropertiesSection.StylePropertiesSection(
        new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel), matchedStyles,
        matchedStyles.nodeStyles()[0], 0, null, null, null);
    renderElementIntoDOM(section.element);

    let selectorSpan = section.element.querySelector<HTMLElement>('.selector .simple-selector');
    let tooltip = section.element.querySelector('devtools-tooltip');
    assert.exists(selectorSpan);
    assert.exists(tooltip);
    selectorSpan.dispatchEvent(new MouseEvent('mouseenter'));
    clock.tick(tooltip.hoverDelay);
    assert.isTrue(tooltip.open, 'Expected specificity tooltip to open on initial selector hover');
    selectorSpan.dispatchEvent(new MouseEvent('mouseleave'));
    assert.isFalse(tooltip.open);

    section.markSelectorMatches();

    selectorSpan = section.element.querySelector<HTMLElement>('.selector .simple-selector');
    tooltip = section.element.querySelector('devtools-tooltip');
    assert.exists(selectorSpan);
    assert.exists(tooltip);
    selectorSpan.dispatchEvent(new MouseEvent('mouseenter'));
    clock.tick(tooltip.hoverDelay);
    assert.isTrue(tooltip.open, 'Expected specificity tooltip to open on selector hover after markSelectorMatches');
    selectorSpan.dispatchEvent(new MouseEvent('mouseleave'));

    section.startEditingSelector();
    section.editingSelectorCancelled();

    selectorSpan = section.element.querySelector<HTMLElement>('.selector .simple-selector');
    tooltip = section.element.querySelector('devtools-tooltip');
    assert.exists(selectorSpan);
    assert.exists(tooltip);
    assert.strictEqual(tooltip.anchor, selectorSpan,
                       'Expected specificity tooltip to re-attach to selector span after editing');
    selectorSpan.dispatchEvent(new MouseEvent('mouseenter'));
    clock.tick(tooltip.hoverDelay);
    assert.isTrue(tooltip.open, 'Expected specificity tooltip to open on selector hover after editing');
  });

  it('keeps the rule origin link clickable when an ancestor @media query is present', async () => {
    const cssModel = createTarget({connection}).model(SDK.CSSModel.CSSModel);
    assert.exists(cssModel);
    const origin = Protocol.CSS.StyleSheetOrigin.Regular;
    const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
    const range = {startLine: 0, startColumn: 0, endLine: 0, endColumn: 10};
    const matchedStyles = await getMatchedStylesWithStylesheet({
      cssModel,
      origin,
      styleSheetId,
      sourceURL: 'http://example.com/styles.css',
      matchedPayload: [{
        rule: {
          selectorList: {selectors: [{text: 'body', range}], text: 'body'},
          origin,
          styleSheetId,
          media: [{text: '(max-width: 1400px)', source: Protocol.CSS.CSSMediaSource.MediaRule, styleSheetId, range}],
          ruleTypes: [Protocol.CSS.CSSRuleType.MediaRule],
          style: {cssProperties: [{name: 'font-size', value: '36px'}], shorthandEntries: [], styleSheetId, range},
        },
        matchingSelectors: [0],
      }],
      connection,
    });

    const section = new Elements.StylePropertiesSection.StylePropertiesSection(
        new Elements.StylesSidebarPane.StylesSidebarPane(computedStyleModel), matchedStyles,
        matchedStyles.nodeStyles()[0], 0, null, null, null);
    const container = new UI.Widget.VBox({useShadowDom: true});
    renderElementIntoDOM(container, {width: 400, height: 120});
    Elements.StandaloneStylesContainer.DEFAULT_VIEW({sections: [section]}, undefined, container.contentElement);
    await raf();
    await UI.Widget.Widget.allUpdatesComplete;

    const subtitleLink = section.element.querySelector<HTMLElement>('.styles-section-subtitle .devtools-link');
    assert.exists(subtitleLink);
    const rect = subtitleLink.getBoundingClientRect();
    assert.isAbove(rect.width, 0);
    assert.isAbove(rect.height, 0);
    const shadowRoot = container.element.shadowRoot;
    assert.exists(shadowRoot);

    const x = rect.left + rect.width / 2;
    for (const y of [rect.top + 1, rect.top + rect.height / 2, rect.bottom - 1]) {
      const hitTarget = shadowRoot.elementFromPoint(x, y);
      assert.isTrue(subtitleLink.contains(hitTarget),
                    `Expected rule origin link to receive hit test at y=${y}, got ${hitTarget?.outerHTML}`);
    }
  });
});

// Copyright 2016 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Protocol from '../../generated/protocol.js';
import type * as CodeMirror from '../../third_party/codemirror.next/codemirror.next.js';
import * as Platform from '../platform/platform.js';

import {CSSMetadata, cssMetadata, CSSWideKeyword} from './CSSMetadata.js';
import type {CSSModel} from './CSSModel.js';
import {CSSProperty} from './CSSProperty.js';
import * as PropertyParser from './CSSPropertyParser.js';
import type {Match, Matcher, SyntaxTree} from './CSSPropertyParser.js';
import {
  AnchorFunctionMatcher,
  AngleMatcher,
  AttributeMatcher,
  AutoBaseMatcher,
  BaseVariableMatcher,
  BezierMatcher,
  BinOpMatcher,
  ColorMatcher,
  ColorMixMatcher,
  ContrastColorMatcher,
  CustomFunctionMatcher,
  defaultValueForCSSType,
  EnvFunctionMatcher,
  FlexGridGridLanesMatcher,
  GridTemplateMatcher,
  ImportantMatcher,
  LengthMatcher,
  LightDarkColorMatcher,
  LinearGradientMatcher,
  LinkableNameMatcher,
  localEvalCSS,
  MathFunctionMatcher,
  PositionAnchorMatcher,
  PositionAreaMatcher,
  PositionTryMatcher,
  RelativeColorChannelMatcher,
  ShadowMatcher,
  StringMatcher,
  URLMatcher,
  VariableMatcher,
  VariableNameMatcher,
} from './CSSPropertyParserMatchers.js';
import {
  CSSAtRule,
  CSSFunctionRule,
  CSSKeyframeRule,
  CSSKeyframesRule,
  CSSPositionTryRule,
  CSSPropertyRule,
  CSSStyleRule,
} from './CSSRule.js';
import {CSSStyleDeclaration, Type} from './CSSStyleDeclaration.js';
import {type DOMNode, NodeType} from './DOMModel.js';

function containsStyle(styles: CSSStyleDeclaration[]|Set<CSSStyleDeclaration>, query: CSSStyleDeclaration): boolean {
  if (!query.styleSheetId || !query.range) {
    return false;
  }
  for (const style of styles) {
    if (query.styleSheetId === style.styleSheetId && style.range && query.range.equal(style.range)) {
      return true;
    }
  }
  return false;
}

function containsCustomProperties(style: CSSStyleDeclaration): boolean {
  const properties = style.allProperties();
  return properties.some(property => cssMetadata().isCustomProperty(property.name));
}

function containsInherited(style: CSSStyleDeclaration): boolean {
  const properties = style.allProperties();
  for (let i = 0; i < properties.length; ++i) {
    const property = properties[i];
    // Does this style contain non-overridden inherited property?
    if (property.activeInStyle() && cssMetadata().isPropertyInherited(property.name)) {
      return true;
    }
  }
  return false;
}

function cleanUserAgentPayload(payload: Protocol.CSS.RuleMatch[]): Protocol.CSS.RuleMatch[] {
  for (const ruleMatch of payload) {
    cleanUserAgentSelectors(ruleMatch);
  }

  // Merge UA rules that are sequential and have similar selector/media.
  const cleanMatchedPayload = [];
  for (const ruleMatch of payload) {
    const lastMatch = cleanMatchedPayload[cleanMatchedPayload.length - 1];
    if (!lastMatch || ruleMatch.rule.origin !== 'user-agent' || lastMatch.rule.origin !== 'user-agent' ||
        ruleMatch.rule.selectorList.text !== lastMatch.rule.selectorList.text ||
        mediaText(ruleMatch) !== mediaText(lastMatch)) {
      cleanMatchedPayload.push(ruleMatch);
      continue;
    }
    mergeRule(ruleMatch, lastMatch);
  }
  return cleanMatchedPayload;

  function mergeRule(from: Protocol.CSS.RuleMatch, to: Protocol.CSS.RuleMatch): void {
    const shorthands = new Map<string, string>();
    const properties = new Map<string, string>();
    for (const entry of to.rule.style.shorthandEntries) {
      shorthands.set(entry.name, entry.value);
    }
    for (const entry of to.rule.style.cssProperties) {
      properties.set(entry.name, entry.value);
    }
    for (const entry of from.rule.style.shorthandEntries) {
      shorthands.set(entry.name, entry.value);
    }
    for (const entry of from.rule.style.cssProperties) {
      properties.set(entry.name, entry.value);
    }
    to.rule.style.shorthandEntries = [...shorthands.entries()].map(([name, value]) => ({name, value}));
    to.rule.style.cssProperties = [...properties.entries()].map(([name, value]) => ({name, value}));
  }

  function mediaText(ruleMatch: Protocol.CSS.RuleMatch): string|null {
    if (!ruleMatch.rule.media) {
      return null;
    }
    return ruleMatch.rule.media.map(media => media.text).join(', ');
  }

  function cleanUserAgentSelectors(ruleMatch: Protocol.CSS.RuleMatch): void {
    const {matchingSelectors, rule} = ruleMatch;
    if (rule.origin !== 'user-agent' || !matchingSelectors.length) {
      return;
    }
    rule.selectorList.selectors = rule.selectorList.selectors.filter((_, i) => matchingSelectors.includes(i));
    rule.selectorList.text = rule.selectorList.selectors.map(item => item.text).join(', ');
    ruleMatch.matchingSelectors = matchingSelectors.map((_, i) => i);
  }
}

function parseCustomHighlightName(selectorText: string): string|null {
  return selectorText.match(/::highlight\(([^)]+)\)/)?.[1] ?? null;
}

/**
 * Return a mapping of the highlight names in the specified RuleMatch to
 * the indices of selectors in that selector list with that highlight name.
 *
 * For example, consider the following ruleset:
 * span::highlight(foo), div, #mySpan::highlight(bar), .highlighted::highlight(foo) {
 *   color: blue;
 * }
 *
 * For a <span id="mySpan" class="highlighted"></span>, a RuleMatch for that span
 * would have matchingSelectors [0, 2, 3] indicating that the span
 * matches all of the highlight selectors.
 *
 * For that RuleMatch, this function would produce the following map:
 * {
 *  "foo": [0, 3],
 *  "bar": [2]
 * }
 *
 * @param ruleMatch
 * @returns A mapping of highlight names to lists of indices into the selector
 * list associated with ruleMatch. The indices correspond to the selectors in the rule
 * associated with the key's highlight name.
 */
function customHighlightNamesToMatchingSelectorIndices(ruleMatch: Protocol.CSS.RuleMatch,
                                                       highlightNames: Set<string>): Map<string, number[]> {
  const highlightNamesToMatchingSelectors = new Map<string, number[]>();

  for (let i = 0; i < ruleMatch.matchingSelectors.length; i++) {
    const matchingSelectorIndex = ruleMatch.matchingSelectors[i];
    const selectorText = ruleMatch.rule.selectorList.selectors[matchingSelectorIndex].text;
    const highlightName = parseCustomHighlightName(selectorText);
    if (highlightName) {
      const selectorsForName = highlightNamesToMatchingSelectors.get(highlightName);
      if (selectorsForName) {
        selectorsForName.push(matchingSelectorIndex);
      } else {
        highlightNamesToMatchingSelectors.set(highlightName, [matchingSelectorIndex]);
      }
    }
  }

  const universalSelectors = highlightNamesToMatchingSelectors.get('*');
  if (universalSelectors) {
    for (const highlightName of highlightNames) {
      const selectorsForName = highlightNamesToMatchingSelectors.get(highlightName) ?? [];
      highlightNamesToMatchingSelectors.set(highlightName, [...selectorsForName, ...universalSelectors]);
    }
  }
  return highlightNamesToMatchingSelectors;
}

function getCustomHighlightNames(pseudoPayload: Protocol.CSS.PseudoElementMatches[]): Set<string> {
  const highlightNames = new Set<string>();
  for (const entryPayload of pseudoPayload) {
    if (entryPayload.pseudoType !== Protocol.DOM.PseudoType.Highlight || !entryPayload.matches) {
      continue;
    }
    for (const ruleMatch of entryPayload.matches) {
      for (const matchingSelectorIndex of ruleMatch.matchingSelectors) {
        const selectorText = ruleMatch.rule.selectorList.selectors[matchingSelectorIndex].text;
        const highlightName = parseCustomHighlightName(selectorText);
        if (highlightName && highlightName !== '*') {
          highlightNames.add(highlightName);
        }
      }
    }
  }
  return highlightNames;
}

function queryMatches(style: CSSStyleDeclaration): boolean {
  if (!style.parentRule) {
    return true;
  }
  const parentRule = style.parentRule as CSSStyleRule;
  const queries = [...parentRule.media, ...parentRule.containerQueries, ...parentRule.supports, ...parentRule.scopes];
  for (const query of queries) {
    if (!query.active()) {
      return false;
    }
  }
  return true;
}

function originatingElement(node: DOMNode): DOMNode {
  let current = node;
  while (current.pseudoType() && current.parentNode) {
    current = current.parentNode;
  }
  return current;
}

// Mirrors Blink's FlatTreeTraversal::ParentElement: follows assigned <slot>, skips ShadowRoot, stops at Document.
async function parentElementInFlatTree(node: DOMNode): Promise<DOMNode|null> {
  if (node.hasAssignedSlot()) {
    return await node.assignedSlot?.deferredNode.resolvePromise() ?? null;
  }

  let parent = node.parentNode;
  while (parent?.isShadowRoot()) {
    parent = parent.parentNode;
  }
  if (!parent || parent.nodeType() === NodeType.DOCUMENT_NODE) {
    return null;
  }
  return parent;
}

function treeScopeNodeId(node: DOMNode, property: CSSProperty): Protocol.DOM.BackendNodeId|undefined {
  return property.ownerStyle.type === Type.Inline ? node.getTreeRoot()?.backendNodeId() :
                                                    property.ownerStyle.parentRule?.treeScope;
}

function treeScopeDistance(node: DOMNode, property: CSSProperty): number {
  const nodeId = treeScopeNodeId(node, property);
  if (nodeId === undefined) {
    return -1;
  }
  return distanceToTreeScope(node, nodeId);
}

/**
 * Distance from node to parent that is the tree scope. Returns -1 if tree scope is not found.
 *
 * @param node The child node to start from.
 * @param treeScope The tree scope node ID.
 * @returns The distance to the tree scope node, or -1 if not found.
 */
export function distanceToTreeScope(node: DOMNode, treeScope: Protocol.DOM.BackendNodeId): number {
  let distance = 0;
  for (let ancestor: DOMNode|null = node.shadowRoots()?.[0] ?? node; ancestor; ancestor = ancestor.parentNode) {
    if (ancestor.backendNodeId() === treeScope) {
      return distance;
    }
    distance++;
  }
  return -1;
}

export interface CSSMatchedStylesPayload {
  cssModel: CSSModel;
  node: DOMNode;
  activePositionFallbackIndex: number;
  inlinePayload: Protocol.CSS.CSSStyle|null;
  attributesPayload: Protocol.CSS.CSSStyle|null;
  matchedPayload: Protocol.CSS.RuleMatch[];
  pseudoPayload: Protocol.CSS.PseudoElementMatches[];
  inheritedPayload: Protocol.CSS.InheritedStyleEntry[];
  inheritedPseudoPayload: Protocol.CSS.InheritedPseudoElementMatches[];
  animationsPayload: Protocol.CSS.CSSKeyframesRule[];
  parentLayoutNodeId: Protocol.DOM.NodeId|undefined;
  positionTryRules: Protocol.CSS.CSSPositionTryRule[];
  propertyRules: Protocol.CSS.CSSPropertyRule[];
  cssPropertyRegistrations: Protocol.CSS.CSSPropertyRegistration[];
  atRules: Protocol.CSS.CSSAtRule[];
  animationStylesPayload: Protocol.CSS.CSSAnimationStyle[];
  transitionsStylePayload: Protocol.CSS.CSSStyle|null;
  inheritedAnimatedPayload: Protocol.CSS.InheritedAnimatedStyleEntry[];
  functionRules: Protocol.CSS.CSSFunctionRule[];
}

export interface CSSType {
  type: string;
  isCSSTokens: boolean;
}

export class CSSRegisteredProperty {
  #registration: Protocol.CSS.CSSPropertyRegistration|CSSPropertyRule;
  #cssModel: CSSModel;
  #style?: CSSStyleDeclaration;
  constructor(cssModel: CSSModel, registration: CSSPropertyRule|Protocol.CSS.CSSPropertyRegistration) {
    this.#cssModel = cssModel;
    this.#registration = registration;
  }

  propertyName(): string {
    return this.#registration instanceof CSSPropertyRule ? this.#registration.propertyName().text :
                                                           this.#registration.propertyName;
  }

  initialValue(): string|null {
    return this.#registration instanceof CSSPropertyRule ? this.#registration.initialValue() :
                                                           this.#registration.initialValue?.text ?? null;
  }

  inherits(): boolean {
    return this.#registration instanceof CSSPropertyRule ? this.#registration.inherits() : this.#registration.inherits;
  }

  syntax(): string {
    return this.#registration instanceof CSSPropertyRule ? this.#registration.syntax() :
                                                           `"${this.#registration.syntax}"`;
  }

  parseValue(matchedStyles: CSSMatchedStyles, computedStyles: Map<string, string>|null):
      PropertyParser.BottomUpTreeMatching|null {
    const value = this.initialValue();
    if (!value) {
      return null;
    }

    return PropertyParser.matchDeclaration(
        this.propertyName(), value, matchedStyles.propertyMatchers(this.style(), computedStyles));
  }

  #asCSSProperties(): Protocol.CSS.CSSProperty[] {
    if (this.#registration instanceof CSSPropertyRule) {
      return [];
    }
    const {inherits, initialValue, syntax} = this.#registration;
    const properties = [
      {name: 'inherits', value: `${inherits}`},
      {name: 'syntax', value: `"${syntax}"`},
    ];
    if (initialValue !== undefined) {
      properties.push({name: 'initial-value', value: initialValue.text});
    }
    return properties;
  }

  style(): CSSStyleDeclaration {
    if (!this.#style) {
      this.#style = this.#registration instanceof CSSPropertyRule ?
          this.#registration.style :
          new CSSStyleDeclaration(
              this.#cssModel, null, {cssProperties: this.#asCSSProperties(), shorthandEntries: []}, Type.Pseudo);
    }
    return this.#style;
  }
}

export class CSSMatchedStyles {
  #cssModel: CSSModel;
  #node: DOMNode;
  #addedStyles = new Map<CSSStyleDeclaration, DOMNode>();
  #matchingSelectors = new Map<number, Map<string, boolean>>();
  #keyframes: CSSKeyframesRule[] = [];
  #registeredProperties: CSSRegisteredProperty[];
  #registeredPropertyMap = new Map<string, CSSRegisteredProperty>();
  #nodeForStyle = new Map<CSSStyleDeclaration, DOMNode|null>();
  #inheritedStyles = new Set<CSSStyleDeclaration>();
  #styleToDOMCascade = new Map<CSSStyleDeclaration, DOMInheritanceCascade>();
  #parentLayoutNodeId: Protocol.DOM.NodeId|undefined;
  #positionTryRules: CSSPositionTryRule[];
  #activePositionFallbackIndex: number;
  #mainDOMCascade?: DOMInheritanceCascade;
  #pseudoDOMCascades?: Map<Protocol.DOM.PseudoType, DOMInheritanceCascade>;
  #customHighlightPseudoDOMCascades?: Map<string, DOMInheritanceCascade>;
  #functionRules: CSSFunctionRule[];
  #atRules: CSSAtRule[];
  #functionRuleMap = new Map<string, CSSFunctionRule[]>();
  #environmentVariables: Record<string, string> = {};

  static async create(payload: CSSMatchedStylesPayload): Promise<CSSMatchedStyles> {
    const cssMatchedStyles = new CSSMatchedStyles(payload);
    await cssMatchedStyles.#init(payload);
    return cssMatchedStyles;
  }

  private constructor({
    cssModel,
    node,
    animationsPayload,
    parentLayoutNodeId,
    positionTryRules,
    propertyRules,
    cssPropertyRegistrations,
    activePositionFallbackIndex,
    functionRules,
    atRules,
  }: CSSMatchedStylesPayload) {
    this.#cssModel = cssModel;
    this.#node = node;
    this.#registeredProperties = [
      ...propertyRules.map(rule => new CSSPropertyRule(cssModel, rule)),
      ...cssPropertyRegistrations,
    ].map(r => new CSSRegisteredProperty(cssModel, r));
    if (animationsPayload) {
      this.#keyframes = animationsPayload.map(rule => new CSSKeyframesRule(cssModel, rule));
    }
    this.#positionTryRules = positionTryRules.map(rule => new CSSPositionTryRule(cssModel, rule));
    this.#parentLayoutNodeId = parentLayoutNodeId;
    this.#activePositionFallbackIndex = activePositionFallbackIndex;
    this.#functionRules = functionRules.map(rule => new CSSFunctionRule(cssModel, rule));
    this.#atRules = atRules.map(rule => new CSSAtRule(cssModel, rule));
  }

  async #init({
    matchedPayload,
    inheritedPayload,
    inlinePayload,
    attributesPayload,
    pseudoPayload,
    inheritedPseudoPayload,
    animationStylesPayload,
    transitionsStylePayload,
    inheritedAnimatedPayload,
  }: CSSMatchedStylesPayload): Promise<void> {
    matchedPayload = cleanUserAgentPayload(matchedPayload);
    for (const inheritedResult of inheritedPayload) {
      inheritedResult.matchedCSSRules = cleanUserAgentPayload(inheritedResult.matchedCSSRules);
    }

    this.#environmentVariables = await this.cssModel().getEnvironmentVariables();

    // Resolve flat-tree ancestors once so main, animated, and pseudo inherited cascades stay aligned.
    const maxInheritedDepth = Math.max(inheritedPayload?.length ?? 0, inheritedPseudoPayload?.length ?? 0);
    const inheritedNodes = await this.#resolveInheritedParentNodes(maxInheritedDepth);

    this.#mainDOMCascade = this.#buildMainCascade(inlinePayload, attributesPayload, matchedPayload, inheritedPayload,
                                                  animationStylesPayload, transitionsStylePayload,
                                                  inheritedAnimatedPayload, inheritedNodes);
    [this.#pseudoDOMCascades, this.#customHighlightPseudoDOMCascades] =
        this.#buildPseudoCascades(pseudoPayload, inheritedPseudoPayload, inheritedNodes);

    for (const domCascade of Array.from(this.#customHighlightPseudoDOMCascades.values())
             .concat(Array.from(this.#pseudoDOMCascades.values()))
             .concat(this.#mainDOMCascade)) {
      for (const style of domCascade.styles()) {
        this.#styleToDOMCascade.set(style, domCascade);
      }
    }

    for (const prop of this.#registeredProperties) {
      this.#registeredPropertyMap.set(prop.propertyName(), prop);
    }

    for (const rule of this.#functionRules) {
      const rules = this.#functionRuleMap.get(rule.functionName().text) ?? [];
      rules.push(rule);
      this.#functionRuleMap.set(rule.functionName().text, rules);
    }
  }

  async #resolveInheritedParentNodes(maxDepth: number): Promise<DOMNode[]> {
    const parents: DOMNode[] = [];
    let current: DOMNode|null = this.#node;
    for (let i = 0; i < maxDepth; ++i) {
      current = await parentElementInFlatTree(current);
      if (!current) {
        break;
      }
      parents.push(current);
    }
    return parents;
  }

  #buildMainCascade(
      inlinePayload: Protocol.CSS.CSSStyle|null,
      attributesPayload: Protocol.CSS.CSSStyle|null,
      matchedPayload: Protocol.CSS.RuleMatch[],
      inheritedPayload: Protocol.CSS.InheritedStyleEntry[],
      animationStylesPayload: Protocol.CSS.CSSAnimationStyle[],
      transitionsStylePayload: Protocol.CSS.CSSStyle|null,
      inheritedAnimatedPayload: Protocol.CSS.InheritedAnimatedStyleEntry[],
      inheritedNodes: DOMNode[],
      ): DOMInheritanceCascade {
    const nodeCascades: NodeCascade[] = [];

    const nodeStyles: CSSStyleDeclaration[] = [];

    function addAttributesStyle(this: CSSMatchedStyles): void {
      if (!attributesPayload) {
        return;
      }
      const style = new CSSStyleDeclaration(this.#cssModel, null, attributesPayload, Type.Attributes);
      this.#nodeForStyle.set(style, this.#node);
      nodeStyles.push(style);
    }

    // Transition styles take precedence over animation styles & inline styles.
    if (transitionsStylePayload) {
      const style = new CSSStyleDeclaration(this.#cssModel, null, transitionsStylePayload, Type.Transition);
      this.#nodeForStyle.set(style, this.#node);
      nodeStyles.push(style);
    }

    // Animation styles take precedence over inline styles.
    for (const animationsStyle of animationStylesPayload) {
      const style =
          new CSSStyleDeclaration(this.#cssModel, null, animationsStyle.style, Type.Animation, animationsStyle.name);
      this.#nodeForStyle.set(style, this.#node);
      nodeStyles.push(style);
    }

    // Inline style takes precedence over regular and inherited rules.
    if (inlinePayload && this.#node.nodeType() === NodeType.ELEMENT_NODE) {
      const style = new CSSStyleDeclaration(this.#cssModel, null, inlinePayload, Type.Inline);
      this.#nodeForStyle.set(style, this.#node);
      nodeStyles.push(style);
    }

    // Add rules in reverse order to match the cascade order.
    let addedAttributesStyle;
    for (let i = matchedPayload.length - 1; i >= 0; --i) {
      const rule = new CSSStyleRule(this.#cssModel, matchedPayload[i].rule);
      if ((rule.isInjected() || rule.isUserAgent()) && !addedAttributesStyle) {
        // Show element's Style Attributes after all author rules.
        addedAttributesStyle = true;
        addAttributesStyle.call(this);
      }
      this.#nodeForStyle.set(rule.style, this.#node);
      nodeStyles.push(rule.style);
      this.#addMatchingSelectors(this.#node, rule, matchedPayload[i].matchingSelectors);
    }

    if (!addedAttributesStyle) {
      addAttributesStyle.call(this);
    }
    nodeCascades.push(new NodeCascade(this, nodeStyles, this.#node, false /* #isInherited */));

    // Pair each inherited payload entry with its resolved flat-tree ancestor node.
    for (let i = 0; inheritedPayload && i < inheritedPayload.length && i < inheritedNodes.length; ++i) {
      const parentNode = inheritedNodes[i];
      const inheritedStyles = [];
      const entryPayload = inheritedPayload[i];
      const inheritedAnimatedEntryPayload = inheritedAnimatedPayload[i];
      const inheritedInlineStyle = entryPayload.inlineStyle ?
          new CSSStyleDeclaration(this.#cssModel, null, entryPayload.inlineStyle, Type.Inline) :
          null;
      const inheritedTransitionsStyle = inheritedAnimatedEntryPayload?.transitionsStyle ?
          new CSSStyleDeclaration(
              this.#cssModel, null, inheritedAnimatedEntryPayload?.transitionsStyle, Type.Transition) :
          null;
      const inheritedAnimationStyles =
          inheritedAnimatedEntryPayload?.animationStyles?.map(
              animationStyle => new CSSStyleDeclaration(
                  this.#cssModel, null, animationStyle.style, Type.Animation, animationStyle.name)) ??
          [];
      if (inheritedTransitionsStyle && containsInherited(inheritedTransitionsStyle)) {
        this.#nodeForStyle.set(inheritedTransitionsStyle, parentNode);
        inheritedStyles.push(inheritedTransitionsStyle);
        this.#inheritedStyles.add(inheritedTransitionsStyle);
      }

      for (const inheritedAnimationsStyle of inheritedAnimationStyles) {
        if (!containsInherited(inheritedAnimationsStyle)) {
          continue;
        }

        this.#nodeForStyle.set(inheritedAnimationsStyle, parentNode);
        inheritedStyles.push(inheritedAnimationsStyle);
        this.#inheritedStyles.add(inheritedAnimationsStyle);
      }

      if (inheritedInlineStyle && containsInherited(inheritedInlineStyle)) {
        this.#nodeForStyle.set(inheritedInlineStyle, parentNode);
        inheritedStyles.push(inheritedInlineStyle);
        this.#inheritedStyles.add(inheritedInlineStyle);
      }

      const inheritedMatchedCSSRules = entryPayload.matchedCSSRules || [];
      for (let j = inheritedMatchedCSSRules.length - 1; j >= 0; --j) {
        const inheritedRule = new CSSStyleRule(this.#cssModel, inheritedMatchedCSSRules[j].rule);
        this.#addMatchingSelectors(parentNode, inheritedRule, inheritedMatchedCSSRules[j].matchingSelectors);
        if (!containsInherited(inheritedRule.style)) {
          continue;
        }
        if (!containsCustomProperties(inheritedRule.style)) {
          if (containsStyle(nodeStyles, inheritedRule.style) ||
              containsStyle(this.#inheritedStyles, inheritedRule.style)) {
            continue;
          }
        }
        this.#nodeForStyle.set(inheritedRule.style, parentNode);
        inheritedStyles.push(inheritedRule.style);
        this.#inheritedStyles.add(inheritedRule.style);
      }
      nodeCascades.push(new NodeCascade(this, inheritedStyles, parentNode, true /* #isInherited */));
    }

    return new DOMInheritanceCascade(this, nodeCascades, this.#registeredProperties);
  }

  /**
   * Pseudo rule matches received via the inspector protocol are grouped by pseudo type.
   * For custom highlight pseudos, we need to instead group the rule matches by highlight
   * name in order to produce separate cascades for each highlight name. This is necessary
   * so that styles of ::highlight(foo) are not shown as overriding styles of ::highlight(bar).
   *
   * This helper function takes a list of rule matches and generates separate NodeCascades
   * for each custom highlight name that was matched.
   */
  #buildSplitCustomHighlightCascades(rules: Protocol.CSS.RuleMatch[], node: DOMNode, isInherited: boolean,
                                     highlightNames: Set<string>, pseudoCascades: Map<string, NodeCascade[]>): void {
    const splitHighlightRules = new Map<string, CSSStyleDeclaration[]>();

    for (let j = rules.length - 1; j >= 0; --j) {
      const highlightNamesToMatchingSelectorIndices =
          customHighlightNamesToMatchingSelectorIndices(rules[j], highlightNames);

      for (const [highlightName, matchingSelectors] of highlightNamesToMatchingSelectorIndices) {
        const pseudoRule = new CSSStyleRule(this.#cssModel, rules[j].rule);
        this.#nodeForStyle.set(pseudoRule.style, node);
        if (isInherited) {
          this.#inheritedStyles.add(pseudoRule.style);
        }
        this.#addMatchingSelectors(node, pseudoRule, matchingSelectors);

        const ruleListForHighlightName = splitHighlightRules.get(highlightName);
        if (ruleListForHighlightName) {
          ruleListForHighlightName.push(pseudoRule.style);
        } else {
          splitHighlightRules.set(highlightName, [pseudoRule.style]);
        }
      }
    }

    for (const [highlightName, highlightStyles] of splitHighlightRules) {
      const nodeCascade =
          new NodeCascade(this, highlightStyles, node, isInherited, true /* #isHighlightPseudoCascade*/);
      const cascadeListForHighlightName = pseudoCascades.get(highlightName);
      if (cascadeListForHighlightName) {
        cascadeListForHighlightName.push(nodeCascade);
      } else {
        pseudoCascades.set(highlightName, [nodeCascade]);
      }
    }
  }

  #buildPseudoCascades(pseudoPayload: Protocol.CSS.PseudoElementMatches[],
                       inheritedPseudoPayload: Protocol.CSS.InheritedPseudoElementMatches[], inheritedNodes: DOMNode[]):
      [Map<Protocol.DOM.PseudoType, DOMInheritanceCascade>, Map<string, DOMInheritanceCascade>] {
    const pseudoInheritanceCascades = new Map<Protocol.DOM.PseudoType, DOMInheritanceCascade>();
    const customHighlightPseudoInheritanceCascades = new Map<string, DOMInheritanceCascade>();
    if (!pseudoPayload) {
      return [pseudoInheritanceCascades, customHighlightPseudoInheritanceCascades];
    }

    const pseudoCascades = new Map<Protocol.DOM.PseudoType, NodeCascade[]>();
    const customHighlightPseudoCascades = new Map<string, NodeCascade[]>();
    const highlightNames = getCustomHighlightNames(
        [...pseudoPayload, ...(inheritedPseudoPayload || []).flatMap(entry => entry.pseudoElements)]);
    for (let i = 0; i < pseudoPayload.length; ++i) {
      const entryPayload = pseudoPayload[i];
      // PseudoElement nodes are not created unless "content" css property is set.
      const pseudoElement = this.#node.pseudoElements().get(entryPayload.pseudoType)?.at(-1) || null;
      const pseudoStyles = [];
      const rules = entryPayload.matches || [];

      if (entryPayload.pseudoType === Protocol.DOM.PseudoType.Highlight) {
        this.#buildSplitCustomHighlightCascades(rules, this.#node, false /* #isInherited */, highlightNames,
                                                customHighlightPseudoCascades);
      } else {
        for (let j = rules.length - 1; j >= 0; --j) {
          const pseudoRule = new CSSStyleRule(this.#cssModel, rules[j].rule);
          pseudoStyles.push(pseudoRule.style);
          const nodeForStyle =
              cssMetadata().isHighlightPseudoType(entryPayload.pseudoType) ? this.#node : pseudoElement;
          this.#nodeForStyle.set(pseudoRule.style, nodeForStyle);
          if (nodeForStyle) {
            this.#addMatchingSelectors(nodeForStyle, pseudoRule, rules[j].matchingSelectors);
          }
        }
        const isHighlightPseudoCascade = cssMetadata().isHighlightPseudoType(entryPayload.pseudoType);
        const nodeCascade = new NodeCascade(
            this, pseudoStyles, this.#node, false /* #isInherited */,
            isHighlightPseudoCascade /* #isHighlightPseudoCascade*/);
        pseudoCascades.set(entryPayload.pseudoType, [nodeCascade]);
      }
    }

    if (inheritedPseudoPayload) {
      for (let i = 0; i < inheritedPseudoPayload.length && i < inheritedNodes.length; ++i) {
        const parentNode = inheritedNodes[i];
        const inheritedPseudoMatches = inheritedPseudoPayload[i].pseudoElements;
        for (let j = 0; j < inheritedPseudoMatches.length; ++j) {
          const inheritedEntryPayload = inheritedPseudoMatches[j];
          const rules = inheritedEntryPayload.matches || [];

          if (inheritedEntryPayload.pseudoType === Protocol.DOM.PseudoType.Highlight) {
            this.#buildSplitCustomHighlightCascades(rules, parentNode, true /* #isInherited */, highlightNames,
                                                    customHighlightPseudoCascades);
          } else {
            const pseudoStyles = [];
            for (let k = rules.length - 1; k >= 0; --k) {
              const pseudoRule = new CSSStyleRule(this.#cssModel, rules[k].rule);
              pseudoStyles.push(pseudoRule.style);
              this.#nodeForStyle.set(pseudoRule.style, parentNode);
              this.#inheritedStyles.add(pseudoRule.style);
              this.#addMatchingSelectors(parentNode, pseudoRule, rules[k].matchingSelectors);
            }

            const isHighlightPseudoCascade = cssMetadata().isHighlightPseudoType(inheritedEntryPayload.pseudoType);
            const nodeCascade = new NodeCascade(
                this, pseudoStyles, parentNode, true /* #isInherited */,
                isHighlightPseudoCascade /* #isHighlightPseudoCascade*/);
            const cascadeListForPseudoType = pseudoCascades.get(inheritedEntryPayload.pseudoType);
            if (cascadeListForPseudoType) {
              cascadeListForPseudoType.push(nodeCascade);
            } else {
              pseudoCascades.set(inheritedEntryPayload.pseudoType, [nodeCascade]);
            }
          }
        }
      }
    }

    // Now that we've built the arrays of NodeCascades for each pseudo type, convert them into
    // DOMInheritanceCascades.
    for (const [pseudoType, nodeCascade] of pseudoCascades.entries()) {
      pseudoInheritanceCascades.set(
          pseudoType, new DOMInheritanceCascade(this, nodeCascade, this.#registeredProperties, this.#mainDOMCascade));
    }

    for (const [highlightName, nodeCascade] of customHighlightPseudoCascades.entries()) {
      customHighlightPseudoInheritanceCascades.set(
          highlightName,
          new DOMInheritanceCascade(this, nodeCascade, this.#registeredProperties, this.#mainDOMCascade));
    }

    return [pseudoInheritanceCascades, customHighlightPseudoInheritanceCascades];
  }

  #addMatchingSelectors(this: CSSMatchedStyles, node: DOMNode, rule: CSSStyleRule,
                        matchingSelectorIndices: number[]): void {
    for (const matchingSelectorIndex of matchingSelectorIndices) {
      const selector = rule.selectors[matchingSelectorIndex];
      if (selector) {
        this.#setSelectorMatches(node, selector.text, true);
      }
    }
  }

  node(): DOMNode {
    return this.#node;
  }

  cssModel(): CSSModel {
    return this.#cssModel;
  }

  hasMatchingSelectors(rule: CSSStyleRule): boolean {
    return (rule.selectors.length === 0 || this.getMatchingSelectors(rule).length > 0) && queryMatches(rule.style);
  }

  getParentLayoutNodeId(): Protocol.DOM.NodeId|undefined {
    return this.#parentLayoutNodeId;
  }

  getMatchingSelectors(rule: CSSStyleRule): number[] {
    const node = this.nodeForStyle(rule.style);
    if (!node || typeof node.id !== 'number') {
      return [];
    }
    const map = this.#matchingSelectors.get(node.id);
    if (!map) {
      return [];
    }
    const result = [];
    for (let i = 0; i < rule.selectors.length; ++i) {
      if (map.get(rule.selectors[i].text)) {
        result.push(i);
      }
    }
    return result;
  }

  async recomputeMatchingSelectors(rule: CSSStyleRule): Promise<void> {
    const node = this.nodeForStyle(rule.style);
    if (!node) {
      return;
    }
    const promises = [];
    for (const selector of rule.selectors) {
      promises.push(querySelector.call(this, node, selector.text));
    }
    await Promise.all(promises);

    async function querySelector(this: CSSMatchedStyles, node: DOMNode, selectorText: string): Promise<void> {
      const ownerDocument = node.ownerDocument;
      if (!ownerDocument) {
        return;
      }
      // We assume that "matching" property does not ever change during the
      // MatchedStyleResult's lifetime.
      if (typeof node.id === 'number') {
        const map = this.#matchingSelectors.get(node.id);
        if (map?.has(selectorText)) {
          return;
        }
      }

      if (typeof ownerDocument.id !== 'number') {
        return;
      }
      const matchingNodeIds = await this.#node.domModel().querySelectorAll(ownerDocument.id, selectorText);

      if (matchingNodeIds) {
        if (typeof node.id === 'number') {
          this.#setSelectorMatches(node, selectorText, matchingNodeIds.indexOf(node.id) !== -1);
        } else {
          this.#setSelectorMatches(node, selectorText, false);
        }
      }
    }
  }

  addNewRule(rule: CSSStyleRule, node: DOMNode): Promise<void> {
    this.#addedStyles.set(rule.style, node);
    return this.recomputeMatchingSelectors(rule);
  }

  #setSelectorMatches(node: DOMNode, selectorText: string, value: boolean): void {
    if (typeof node.id !== 'number') {
      return;
    }
    let map = this.#matchingSelectors.get(node.id);
    if (!map) {
      map = new Map();
      this.#matchingSelectors.set(node.id, map);
    }
    map.set(selectorText, value);
  }

  nodeStyles(): CSSStyleDeclaration[] {
    Platform.assertNotNullOrUndefined(this.#mainDOMCascade);
    return this.#mainDOMCascade.styles();
  }

  inheritedStyles(): CSSStyleDeclaration[] {
    return this.#mainDOMCascade?.styles().filter(style => this.isInherited(style)) ?? [];
  }

  animationStyles(): CSSStyleDeclaration[] {
    return this.#mainDOMCascade?.styles().filter(style => !this.isInherited(style) && style.type === Type.Animation) ??
        [];
  }

  transitionsStyle(): CSSStyleDeclaration|null {
    return this.#mainDOMCascade?.styles().find(style => !this.isInherited(style) && style.type === Type.Transition) ??
        null;
  }

  registeredProperties(): CSSRegisteredProperty[] {
    return this.#registeredProperties;
  }

  getRegisteredProperty(name: string): CSSRegisteredProperty|undefined {
    return this.#registeredPropertyMap.get(name);
  }

  getRegisteredFunction(name: string, sourceProperty: CSSProperty):
      {treeScopeDistance: number, registeredFunction?: string} {
    const minTreeScopeDistance = treeScopeDistance(this.#node, sourceProperty);
    const functionRules = this.#functionRuleMap.get(name) ?? [];
    let result: {treeScopeDistance: number, registeredFunction?: string} = {treeScopeDistance: -1};
    for (const functionRule of functionRules) {
      if (!functionRule.treeScope) {
        continue;
      }
      const distance = distanceToTreeScope(this.#node, functionRule.treeScope);
      if (distance === -1 || distance < minTreeScopeDistance) {
        continue;
      }

      if (result.treeScopeDistance === -1 || distance < result.treeScopeDistance) {
        result = {registeredFunction: functionRule.nameWithParameters(), treeScopeDistance: distance};
      }
    }
    return result;
  }

  functionRules(): CSSFunctionRule[] {
    return this.#functionRules;
  }

  atRules(): CSSAtRule[] {
    return this.#atRules;
  }

  keyframes(): CSSKeyframesRule[] {
    return this.#keyframes;
  }

  positionTryRules(): CSSPositionTryRule[] {
    return this.#positionTryRules;
  }

  activePositionFallbackIndex(): number {
    return this.#activePositionFallbackIndex;
  }

  pseudoStyles(pseudoType: Protocol.DOM.PseudoType): CSSStyleDeclaration[] {
    Platform.assertNotNullOrUndefined(this.#pseudoDOMCascades);
    const domCascade = this.#pseudoDOMCascades.get(pseudoType);
    return domCascade ? domCascade.styles() : [];
  }

  pseudoTypes(): Set<Protocol.DOM.PseudoType> {
    Platform.assertNotNullOrUndefined(this.#pseudoDOMCascades);
    return new Set(this.#pseudoDOMCascades.keys());
  }

  customHighlightPseudoStyles(highlightName: string): CSSStyleDeclaration[] {
    Platform.assertNotNullOrUndefined(this.#customHighlightPseudoDOMCascades);
    const domCascade = this.#customHighlightPseudoDOMCascades.get(highlightName);
    return domCascade ? domCascade.styles() : [];
  }

  customHighlightPseudoNames(): Set<string> {
    Platform.assertNotNullOrUndefined(this.#customHighlightPseudoDOMCascades);
    return new Set(this.#customHighlightPseudoDOMCascades.keys());
  }

  /**
   * Looks for a rule with the same selector chain as a specific parent rule of the current one.
   * This finds a rule with the same guaranteed specificity, not necessarily THE parent rule,
   * as the same selector string can be used on multiple rules in the same scope, in the same
   * or different stylesheet.
   *
   * @param rule The (nested) rule whose parent rule selector should be matched
   * @param nestingIndex Nesting depth of the parent selector to be matched, with 0 meaning direct parent, 1 grandparent rule and so on
   * @returns A rule with the same selector chain and specificity as selected parent rule, if found. `null` otherwise
   */
  findParentRule(rule: CSSStyleRule, nestingIndex: number): CSSStyleRule|null {
    const selectorText = rule.nestingSelectors?.[nestingIndex];
    if (!selectorText) {
      return null;
    }
    const nestingSelectors = rule.nestingSelectors?.slice(nestingIndex + 1) ?? [];

    const matchCascade = (cascade: DOMInheritanceCascade): CSSStyleRule|null => {
      for (const style of cascade.styles()) {
        const parentRule = style.parentRule;
        if (!(parentRule instanceof CSSStyleRule)) {
          continue;
        }
        if (parentRule.selectorText() !== selectorText) {
          continue;
        }
        const ruleNestingSelectors = parentRule.nestingSelectors ?? [];
        if (ruleNestingSelectors.length !== nestingSelectors.length) {
          continue;
        }
        let matchesChain = true;
        for (let i = 0; i < nestingSelectors.length; i++) {
          if (ruleNestingSelectors[i] !== nestingSelectors[i]) {
            matchesChain = false;
            break;
          }
        }
        if (matchesChain) {
          return parentRule;
        }
      }
      return null;
    };

    if (this.#mainDOMCascade) {
      const match = matchCascade(this.#mainDOMCascade);
      if (match) {
        return match;
      }
    }

    if (this.#pseudoDOMCascades) {
      for (const cascade of this.#pseudoDOMCascades.values()) {
        const match = matchCascade(cascade);
        if (match) {
          return match;
        }
      }
    }

    if (this.#customHighlightPseudoDOMCascades) {
      for (const cascade of this.#customHighlightPseudoDOMCascades.values()) {
        const match = matchCascade(cascade);
        if (match) {
          return match;
        }
      }
    }

    return null;
  }

  nodeForStyle(style: CSSStyleDeclaration): DOMNode|null {
    return this.#addedStyles.get(style) || this.#nodeForStyle.get(style) || null;
  }

  availableCSSVariables(style: CSSStyleDeclaration): string[] {
    const domCascade = this.#styleToDOMCascade.get(style);
    return domCascade ? domCascade.findAvailableCSSVariables(style) : [];
  }

  computeCSSVariable(style: CSSStyleDeclaration, variableName: string, containerNode?: DOMNode): CSSVariableValue|null {
    if (style.parentRule instanceof CSSKeyframeRule) {
      // The resolution of the variables inside of a CSS keyframe rule depends on where this keyframe rule is used.
      // So, we need to find the style with active CSS property `animation-name` that equals to the keyframe's name.
      const keyframeName = style.parentRule.parentRuleName();
      const activeStyle = this.#mainDOMCascade?.styles().find(searchStyle => {
        return searchStyle.allProperties().some(
            property => property.name === 'animation-name' && property.value === keyframeName &&
                this.#mainDOMCascade?.propertyState(property) === PropertyState.ACTIVE);
      });

      if (!activeStyle) {
        return null;
      }

      style = activeStyle;
    }

    const domCascade = this.#styleToDOMCascade.get(style);
    return domCascade ? domCascade.computeCSSVariable(style, variableName, containerNode) : null;
  }

  computeAttribute(style: CSSStyleDeclaration, attributeName: string, type: CSSType): string|null {
    const domCascade = this.#styleToDOMCascade.get(style);
    return domCascade ? domCascade.computeAttribute(style, attributeName, type) : null;
  }

  originatingNodeForStyle(style: CSSStyleDeclaration): DOMNode|null {
    let node: DOMNode|null = this.nodeForStyle(style) ?? this.node();

    // If it's a pseudo-element, we need to find the originating element.
    while (node?.pseudoType()) {
      node = node.parentNode;
    }
    return node;
  }

  rawAttributeValueFromStyle(style: CSSStyleDeclaration, attributeName: string): string|null {
    const node = this.originatingNodeForStyle(style);
    if (!node) {
      return null;
    }
    return node.getAttribute(attributeName) ?? null;
  }

  resolveProperty(name: string, ownerStyle: CSSStyleDeclaration): CSSProperty|null {
    return this.#styleToDOMCascade.get(ownerStyle)?.resolveProperty(name, ownerStyle) ?? null;
  }

  resolveGlobalKeyword(property: CSSProperty, keyword: CSSWideKeyword): CSSValueSource|null {
    const resolved = this.#styleToDOMCascade.get(property.ownerStyle)?.resolveGlobalKeyword(property, keyword);
    return resolved ? new CSSValueSource(resolved) : null;
  }

  isInherited(style: CSSStyleDeclaration): boolean {
    return this.#inheritedStyles.has(style);
  }

  propertyState(property: CSSProperty): PropertyState|null {
    const domCascade = this.#styleToDOMCascade.get(property.ownerStyle);
    return domCascade ? domCascade.propertyState(property) : null;
  }

  isPropertyOverriddenByAnimation(property: CSSProperty): boolean {
    const domCascade = this.#styleToDOMCascade.get(property.ownerStyle);
    return domCascade?.isPropertyOverriddenByAnimation(property) ?? false;
  }

  resetActiveProperties(): void {
    Platform.assertNotNullOrUndefined(this.#mainDOMCascade);
    Platform.assertNotNullOrUndefined(this.#pseudoDOMCascades);
    Platform.assertNotNullOrUndefined(this.#customHighlightPseudoDOMCascades);
    this.#mainDOMCascade.reset();
    for (const domCascade of this.#pseudoDOMCascades.values()) {
      domCascade.reset();
    }

    for (const domCascade of this.#customHighlightPseudoDOMCascades.values()) {
      domCascade.reset();
    }
  }

  propertyMatchers(style: CSSStyleDeclaration, computedStyles: Map<string, string>|null): Array<Matcher<Match>> {
    return [
      new VariableMatcher(this, style),
      new VariableNameMatcher(this, style),
      new ColorMatcher(() => computedStyles?.get('color') ?? null),
      new ColorMixMatcher(),
      new ContrastColorMatcher(),
      new URLMatcher(),
      new AngleMatcher(),
      new LinkableNameMatcher(),
      new BezierMatcher(),
      new StringMatcher(),
      new ShadowMatcher(),
      new LightDarkColorMatcher(style),
      new GridTemplateMatcher(),
      new LinearGradientMatcher(),
      new AnchorFunctionMatcher(),
      new PositionAnchorMatcher(),
      new FlexGridGridLanesMatcher(),
      new PositionAreaMatcher(),
      new PositionTryMatcher(),
      new LengthMatcher(),
      new MathFunctionMatcher(),
      new CustomFunctionMatcher(),
      new AutoBaseMatcher(),
      new BinOpMatcher(),
      new RelativeColorChannelMatcher(),
      new AttributeMatcher(this, style),
      new EnvFunctionMatcher(this),
    ];
  }

  environmentVariable(name: string): string|undefined {
    return this.#environmentVariables[name];
  }
}

class NodeCascade {
  #matchedStyles: CSSMatchedStyles;
  readonly styles: CSSStyleDeclaration[];
  readonly #isInherited: boolean;
  readonly propertiesState = new Map<CSSProperty, PropertyState>();
  readonly propertiesOverriddenByAnimation = new Set<CSSProperty>();
  readonly activeProperties = new Map<string, CSSProperty>();
  readonly #node: DOMNode;
  constructor(
      matchedStyles: CSSMatchedStyles, styles: CSSStyleDeclaration[], node: DOMNode, isInherited: boolean,
      readonly isHighlightPseudoCascade = false) {
    this.#matchedStyles = matchedStyles;
    this.styles = styles;
    this.#isInherited = isInherited;
    this.#node = node;
  }

  node(): DOMNode {
    return this.#node;
  }

  *
      #activeCascadeProperties(
          includeNonInherited: boolean,
          onInactive?: (property: CSSProperty) => void,
          ): Generator<CSSProperty> {
    const metadata = cssMetadata();
    for (let i = this.styles.length - 1; i >= 0; i--) {
      const style = this.styles[i];
      const rule = style.parentRule;
      // Compute cascade for CSSStyleRules only.
      if (rule && !(rule instanceof CSSStyleRule)) {
        continue;
      }
      if (rule && !this.#matchedStyles.hasMatchingSelectors(rule)) {
        continue;
      }

      for (const property of style.allProperties()) {
        // Do not pick non-inherited properties from inherited styles.
        if (!includeNonInherited && this.#isInherited) {
          if (this.isHighlightPseudoCascade) {
            // All properties are inherited for highlight pseudos, but custom
            // variables do not come from the inherited pseudo elements.
            if (property.name.startsWith('--')) {
              continue;
            }
          } else if (!metadata.isPropertyInherited(property.name)) {
            continue;
          }
        }

        // When a property does not have a range in an otherwise ranged CSSStyleDeclaration,
        // we consider it as a non-leading property (see computeLeadingProperties()), and most
        // of them are computed longhands. We exclude these from activeProperties calculation,
        // and use parsed longhands instead (see below).
        if (style.range && !property.range) {
          continue;
        }

        if (!property.activeInStyle()) {
          onInactive?.(property);
          continue;
        }

        yield property;
      }
    }
  }

  resolveProperty(name: string): CSSProperty|null {
    const metadata = cssMetadata();
    const canonicalName = metadata.canonicalPropertyName(name);
    const activeProperty = this.activeProperties.get(canonicalName);
    if (activeProperty || !this.#isInherited || this.isHighlightPseudoCascade ||
        (metadata.isPropertyInherited(name) && (this.#matchedStyles.getRegisteredProperty(name)?.inherits() ?? true))) {
      return activeProperty ?? null;
    }

    let winner: CSSProperty|null = null;
    for (const property of this.#activeCascadeProperties(true)) {
      if (metadata.canonicalPropertyName(property.name) === canonicalName &&
          (!winner || !this.#shouldOverload(winner, property))) {
        winner = property;
      }
      for (const longhand of property.getLonghandProperties()) {
        if (metadata.isCSSPropertyName(longhand.name) &&
            metadata.canonicalPropertyName(longhand.name) === canonicalName &&
            (!winner || !this.#shouldOverload(winner, longhand))) {
          winner = longhand;
        }
      }
    }
    return winner;
  }

  computeActiveProperties(): void {
    this.propertiesState.clear();
    this.propertiesOverriddenByAnimation.clear();
    this.activeProperties.clear();

    const metadata = cssMetadata();
    for (const property of this.#activeCascadeProperties(
             false, property => this.propertiesState.set(property, PropertyState.OVERLOADED))) {
      // If the custom property was registered with `inherits: false;`, inherited properties are invalid.
      if (this.#isInherited) {
        const registration = this.#matchedStyles.getRegisteredProperty(property.name);
        if (registration && !registration.inherits()) {
          this.propertiesState.set(property, PropertyState.OVERLOADED);
          continue;
        }
      }

      const canonicalName = metadata.canonicalPropertyName(property.name);
      this.#updatePropertyState(property, canonicalName);
      for (const longhand of property.getLonghandProperties()) {
        if (metadata.isCSSPropertyName(longhand.name)) {
          this.#updatePropertyState(longhand, longhand.name);
        }
      }
    }
  }

  #needsCascadeContextStep(): boolean {
    const node = originatingElement(this.#node);
    if (!node.isInShadowTree() && !node.shadowRoots()?.length && !node.hasAssignedSlot()) {
      return false;
    }

    if (node.ancestorShadowRoot()?.shadowRootType() === 'user-agent') {
      // In UA shadow dom, only standards-track pseudo elements override style attributes. -webkit-* and -internal-*
      // pseudos are still exempt from that to retain legacy behavior.
      const pseudoElement = node.getAttribute('pseudo');
      return !pseudoElement?.startsWith('-webkit-') && !pseudoElement?.startsWith('-internal-');
    }

    return true;
  }

  #shouldOverload(activeProperty: CSSProperty, propertyWithHigherSpecificity: CSSProperty): boolean {
    if (activeProperty.important !== propertyWithHigherSpecificity.important) {
      return activeProperty.important;
    }

    const node = originatingElement(this.#node);
    if (!activeProperty.important) {
      if (propertyWithHigherSpecificity.ownerStyle.type !== Type.Inline || !this.#needsCascadeContextStep()) {
        return false;
      }
      const inlineDistance = treeScopeDistance(node, propertyWithHigherSpecificity);
      return inlineDistance >= 0 && treeScopeDistance(node, activeProperty) > inlineDistance;
    }

    // TODO(crbug.com/40225557): Distinguish user-origin from author-origin injected stylesheets in CDP.
    const activeIsUA = Boolean(activeProperty.ownerStyle.parentRule?.isUserAgent());
    const higherSpecIsUA = Boolean(propertyWithHigherSpecificity.ownerStyle.parentRule?.isUserAgent());
    if (activeIsUA !== higherSpecIsUA) {
      return activeIsUA;
    }

    if (this.#needsCascadeContextStep()) {
      const activeScope = treeScopeNodeId(node, activeProperty);
      const higherSpecScope = treeScopeNodeId(node, propertyWithHigherSpecificity);
      if (activeScope !== undefined && higherSpecScope !== undefined && activeScope !== higherSpecScope) {
        if (propertyWithHigherSpecificity.ownerStyle.type !== Type.Inline) {
          return true;
        }
        const inlineDistance = treeScopeDistance(node, propertyWithHigherSpecificity);
        return inlineDistance >= 0 && treeScopeDistance(node, activeProperty) < inlineDistance;
      }
    }

    const activeRule = activeProperty.ownerStyle.parentRule;
    const higherSpecRule = propertyWithHigherSpecificity.ownerStyle.parentRule;
    if (activeRule instanceof CSSStyleRule && higherSpecRule instanceof CSSStyleRule) {
      return layerIdentifier(activeRule) !== layerIdentifier(higherSpecRule);
    }

    return false;
  }

  #updatePropertyState(propertyWithHigherSpecificity: CSSProperty, canonicalName: string): void {
    const activeProperty = this.activeProperties.get(canonicalName);
    if (activeProperty && this.#shouldOverload(activeProperty, propertyWithHigherSpecificity)) {
      this.propertiesState.set(propertyWithHigherSpecificity, PropertyState.OVERLOADED);
      return;
    }

    if (activeProperty) {
      this.propertiesState.set(activeProperty, PropertyState.OVERLOADED);
      if (propertyWithHigherSpecificity.ownerStyle.type === Type.Animation ||
          propertyWithHigherSpecificity.ownerStyle.type === Type.Transition) {
        this.propertiesOverriddenByAnimation.add(activeProperty);
      }
    }
    this.propertiesState.set(propertyWithHigherSpecificity, PropertyState.ACTIVE);
    this.activeProperties.set(canonicalName, propertyWithHigherSpecificity);
  }
}

// TODO(crbug.com/40225557): Report unique layer IDs in CDP to distinguish anonymous layers without source ranges.
function layerIdentifier(rule: CSSStyleRule): string {
  return rule.layers
      .map(layer => layer.text ||
               `anonymous:${layer.styleSheetId ?? ''}:${
                        layer.range ? `${layer.range.startLine}:${layer.range.startColumn}:${layer.range.endLine}:${
                                          layer.range.endColumn}` :
                                      ''}`)
      .join('.');
}

function isRegular(declaration: CSSProperty|CSSRegisteredProperty): declaration is CSSProperty {
  return 'ownerStyle' in declaration;
}

export class CSSValueSource {
  readonly declaration: CSSProperty|CSSRegisteredProperty;
  constructor(declaration: CSSProperty|CSSRegisteredProperty) {
    this.declaration = declaration;
  }

  get value(): string|null {
    return isRegular(this.declaration) ? this.declaration.value : this.declaration.initialValue();
  }
  get style(): CSSStyleDeclaration {
    return isRegular(this.declaration) ? this.declaration.ownerStyle : this.declaration.style();
  }
  get name(): string {
    return isRegular(this.declaration) ? this.declaration.name : this.declaration.propertyName();
  }
}

export interface CSSVariableValue {
  value: string;
  declaration: CSSValueSource;
}

interface CSSAttributeValue {
  value: string;
}

class SCCRecordEntry {
  #rootDiscoveryTime: number;
  readonly #discoveryTime: number;
  get isRootEntry(): boolean {
    return this.#rootDiscoveryTime === this.#discoveryTime;
  }
  updateRoot(neighbor: SCCRecordEntry): void {
    this.#rootDiscoveryTime = Math.min(this.#rootDiscoveryTime, neighbor.#rootDiscoveryTime);
  }
  constructor(readonly nodeCascade: NodeCascade, readonly name: string, discoveryTime: number) {
    this.#discoveryTime = discoveryTime;
    this.#rootDiscoveryTime = discoveryTime;
  }
}

class SCCRecord {
  #time = 0;
  #stack: SCCRecordEntry[] = [];
  #entries = new Map<NodeCascade, Map<string, SCCRecordEntry>>();

  get(nodeCascade: NodeCascade, variable: string): SCCRecordEntry|undefined {
    return this.#entries.get(nodeCascade)?.get(variable);
  }

  add(nodeCascade: NodeCascade, variable: string): SCCRecordEntry {
    const existing = this.get(nodeCascade, variable);
    if (existing) {
      return existing;
    }
    const entry = new SCCRecordEntry(nodeCascade, variable, this.#time++);
    this.#stack.push(entry);
    let map = this.#entries.get(nodeCascade);
    if (!map) {
      map = new Map();
      this.#entries.set(nodeCascade, map);
    }
    map.set(variable, entry);
    return entry;
  }

  isInInProgressSCC(childRecord: SCCRecordEntry): boolean {
    return this.#stack.includes(childRecord);
  }

  finishSCC(root: SCCRecordEntry): SCCRecordEntry[] {
    const startIndex = this.#stack.lastIndexOf(root);
    console.assert(startIndex >= 0, 'Root is not an in-progress scc');
    return this.#stack.splice(startIndex);
  }
}

function* forEach<T>(array: T[], startAfter?: T): Generator<T> {
  const startIdx = startAfter !== undefined ? array.indexOf(startAfter) + 1 : 0;
  if (startAfter !== undefined && startIdx === 0) {
    return;
  }
  for (let i = startIdx; i < array.length; ++i) {
    yield array[i];
  }
}

class DOMInheritanceCascade {
  readonly #propertiesState = new Map<CSSProperty, PropertyState>();
  readonly #propertiesOverriddenByAnimation = new Set<CSSProperty>();
  readonly #availableCSSVariables = new Map<NodeCascade, Map<string, CSSVariableValue|null>>();
  readonly #computedCSSVariables = new Map<NodeCascade, Map<string, CSSVariableValue|CSSAttributeValue|null>>();
  readonly #styleToNodeCascade = new Map<CSSStyleDeclaration, NodeCascade>();
  #initialized = false;
  readonly #nodeCascades: NodeCascade[];
  #registeredProperties: CSSRegisteredProperty[];
  readonly #matchedStyles: CSSMatchedStyles;
  readonly #fallbackCascade: DOMInheritanceCascade|null = null;
  readonly #styles: CSSStyleDeclaration[] = [];
  constructor(
      matchedStyles: CSSMatchedStyles, nodeCascades: NodeCascade[], registeredProperties: CSSRegisteredProperty[],
      fallbackCascade: DOMInheritanceCascade|null = null) {
    this.#nodeCascades = nodeCascades;
    this.#matchedStyles = matchedStyles;
    this.#registeredProperties = registeredProperties;
    this.#fallbackCascade = fallbackCascade;

    for (const nodeCascade of nodeCascades) {
      for (const style of nodeCascade.styles) {
        this.#styleToNodeCascade.set(style, nodeCascade);
        this.#styles.push(style);
      }
    }
    if (fallbackCascade) {
      for (const [style, nodeCascade] of fallbackCascade.#styleToNodeCascade) {
        if (!this.#styles.includes(style)) {
          this.#styleToNodeCascade.set(style, nodeCascade);
        }
      }
    }
  }

  findAvailableCSSVariables(style: CSSStyleDeclaration): string[] {
    const nodeCascade = this.#styleToNodeCascade.get(style);
    if (!nodeCascade) {
      return [];
    }
    this.#ensureInitialized();
    const availableCSSVariables = this.#availableCSSVariables.get(nodeCascade);
    if (!availableCSSVariables) {
      return [];
    }
    return Array.from(availableCSSVariables.keys());
  }

  #findPropertyInPreviousStyle(property: CSSProperty, filter: (property: CSSProperty) => boolean): CSSProperty|null {
    const cascade = this.#styleToNodeCascade.get(property.ownerStyle);
    if (!cascade) {
      return null;
    }

    for (const style of forEach(cascade.styles, property.ownerStyle)) {
      const candidate =
          style.allProperties().findLast(candidate => candidate.name === property.name && filter(candidate));
      if (candidate) {
        return candidate;
      }
    }
    return null;
  }

  #isInheritedProperty(name: string): boolean {
    return cssMetadata().isPropertyInherited(name) && (this.#findCustomPropertyRegistration(name)?.inherits() ?? true);
  }

  resolveProperty(name: string, ownerStyle: CSSStyleDeclaration): CSSProperty|null {
    const cascade = this.#styleToNodeCascade.get(ownerStyle);
    if (!cascade) {
      return null;
    }
    return this.#resolvePropertyFromCascade(name, cascade);
  }

  #resolvePropertyFromCascade(name: string, cascade: NodeCascade): CSSProperty|null {
    this.#ensureInitialized();
    const activeProperty = cascade.resolveProperty(name);
    if (activeProperty) {
      return activeProperty;
    }

    return this.#findPropertyInParentCascadeIfInherited(name, cascade);
  }

  #findPropertyInParentCascade(name: string, nodeCascade: NodeCascade): CSSProperty|null {
    this.#ensureInitialized();
    const isInherited = this.#isInheritedProperty(name);
    const canonicalName = cssMetadata().canonicalPropertyName(name);
    for (const cascade of forEach(this.#nodeCascades, nodeCascade)) {
      if (cascade.isHighlightPseudoCascade && name.startsWith('--')) {
        continue;
      }
      if (!cascade.isHighlightPseudoCascade && !isInherited) {
        return cascade.resolveProperty(name);
      }
      const inheritedProperty = cascade.activeProperties.get(canonicalName);
      if (inheritedProperty) {
        return inheritedProperty;
      }
    }
    if (this.#fallbackCascade && (!nodeCascade.isHighlightPseudoCascade || name.startsWith('--'))) {
      const fallbackCascade = this.#fallbackCascade.nodeToNodeCascade(nodeCascade.node());
      if (fallbackCascade) {
        return this.#fallbackCascade.#resolvePropertyFromCascade(name, fallbackCascade);
      }
    }
    return null;
  }

  #findPropertyInParentCascadeIfInherited(name: string, nodeCascade: NodeCascade): CSSProperty|null {
    if (!this.#isInheritedProperty(name) && !nodeCascade.isHighlightPseudoCascade) {
      return null;
    }
    return this.#findPropertyInParentCascade(name, nodeCascade);
  }

  #findCustomPropertyRegistration(property: string): CSSRegisteredProperty|null {
    const registration = this.#registeredProperties.find(registration => registration.propertyName() === property);
    return registration ? registration : null;
  }

  resolveGlobalKeyword(property: CSSProperty, keyword: CSSWideKeyword): null|CSSProperty|CSSRegisteredProperty {
    const isPreviousLayer = (other: CSSProperty): boolean => {
      // If there's no parent rule on then it isn't layered and is thus not in a previous one.
      if (!(other.ownerStyle.parentRule instanceof CSSStyleRule)) {
        return false;
      }
      // Element-attached style -> author origin counts as a previous layer transition for revert-layer.
      if (property.ownerStyle.type === Type.Inline) {
        return true;
      }
      // Compare layers
      if (property.ownerStyle.parentRule instanceof CSSStyleRule &&
          other.ownerStyle.parentRule?.origin === Protocol.CSS.StyleSheetOrigin.Regular) {
        return JSON.stringify(other.ownerStyle.parentRule.layers) !==
            JSON.stringify(property.ownerStyle.parentRule.layers);
      }
      return false;
    };

    switch (keyword) {
      case CSSWideKeyword.INITIAL:
        return this.#findCustomPropertyRegistration(property.name);
      case CSSWideKeyword.INHERIT: {
        const nodeCascade = this.#styleToNodeCascade.get(property.ownerStyle);
        return (nodeCascade ? this.#findPropertyInParentCascade(property.name, nodeCascade) : null) ??
            this.#findCustomPropertyRegistration(property.name);
      }
      case CSSWideKeyword.REVERT:
        return this.#findPropertyInPreviousStyle(
                   property,
                   other => other.ownerStyle.parentRule !== null &&
                       other.ownerStyle.parentRule.origin !==
                           (property.ownerStyle.parentRule?.origin ?? Protocol.CSS.StyleSheetOrigin.Regular)) ??
            this.resolveGlobalKeyword(property, CSSWideKeyword.UNSET);
      case CSSWideKeyword.REVERT_LAYER:
        return this.#findPropertyInPreviousStyle(property, isPreviousLayer) ??
            this.resolveGlobalKeyword(property, CSSWideKeyword.REVERT);
      case CSSWideKeyword.REVERT_RULE:
        return this.#findPropertyInPreviousStyle(property, () => true) ??
            this.resolveGlobalKeyword(property, CSSWideKeyword.UNSET);
      case CSSWideKeyword.UNSET: {
        const nodeCascade = this.#styleToNodeCascade.get(property.ownerStyle);
        return (nodeCascade ? this.#findPropertyInParentCascadeIfInherited(property.name, nodeCascade) : null) ??
            this.#findCustomPropertyRegistration(property.name);
      }
    }
  }

  nodeToNodeCascade(node: DOMNode): NodeCascade|null {
    for (const nodeCascade of this.#nodeCascades) {
      if (nodeCascade.node() === node) {
        return nodeCascade;
      }
    }
    if (this.#fallbackCascade) {
      return this.#fallbackCascade.nodeToNodeCascade(node);
    }
    return null;
  }

  computeCSSVariable(style: CSSStyleDeclaration, variableName: string, containerNode?: DOMNode): CSSVariableValue|null {
    this.#ensureInitialized();
    const nodeCascade = containerNode ? this.nodeToNodeCascade(containerNode) : this.#styleToNodeCascade.get(style);
    if (!nodeCascade) {
      return null;
    }
    return this.#computeCSSVariable(nodeCascade, variableName);
  }

  #computeCSSVariable(nodeCascade: NodeCascade, variableName: string, sccRecord = new SCCRecord()): CSSVariableValue
      |null {
    const availableCSSVariables = this.#availableCSSVariables.get(nodeCascade);
    const computedCSSVariables = this.#computedCSSVariables.get(nodeCascade);
    if (!computedCSSVariables || !availableCSSVariables?.has(variableName)) {
      return null;
    }

    if (computedCSSVariables?.has(variableName)) {
      return (computedCSSVariables.get(variableName) as CSSVariableValue | null | undefined) || null;
    }

    let definedValue = availableCSSVariables.get(variableName);
    if (definedValue === undefined || definedValue === null) {
      return null;
    }

    while (definedValue.declaration.declaration instanceof CSSProperty && definedValue.declaration.value) {
      const value = PropertyParser
                        .matchDeclaration(`--${variableName}`, definedValue.declaration.value, [new ImportantMatcher()])
                        ?.getComputedPropertyValueText()
                        .trim();
      if (!value || !CSSMetadata.isCSSWideKeyword(value)) {
        break;
      }
      const declaration = this.#matchedStyles.resolveGlobalKeyword(definedValue.declaration.declaration, value);
      if (!declaration || declaration.value === null) {
        computedCSSVariables.set(variableName, null);
        return null;
      }
      definedValue = {declaration, value: declaration.value};
    }

    const ast = PropertyParser.tokenizeDeclaration(`--${variableName}`, definedValue.value);
    if (!ast) {
      return null;
    }

    return this.#walkTree(
               nodeCascade, ast, definedValue.declaration.style, variableName, sccRecord, definedValue.declaration) as
        CSSVariableValue |
        null;
  }

  computeAttribute(style: CSSStyleDeclaration, attributeName: string, type: CSSType): string|null {
    this.#ensureInitialized();
    const nodeCascade = this.#styleToNodeCascade.get(style);
    if (!nodeCascade) {
      return null;
    }
    return this.#computeAttribute(nodeCascade, style, attributeName, type, new SCCRecord());
  }

  #attributeValueAsType(style: CSSStyleDeclaration, attributeName: string, type: string): string|null {
    const rawValue = this.#matchedStyles.rawAttributeValueFromStyle(style, attributeName);
    if (rawValue === null) {
      return null;
    }
    return localEvalCSS(rawValue, type);
  }

  #attributeValueWithSubstitutions(nodeCascade: NodeCascade, style: CSSStyleDeclaration, attributeName: string,
                                   sccRecord: SCCRecord): string|null {
    const rawValue = this.#matchedStyles.rawAttributeValueFromStyle(style, attributeName);
    if (rawValue === null) {
      return null;
    }
    const ast = PropertyParser.tokenizeDeclaration('--property', rawValue);
    if (!ast) {
      return null;
    }
    return this.#walkTree(nodeCascade, ast, style, `attr(${attributeName})`, sccRecord)?.value ?? null;
  }

  #computeAttribute(
      nodeCascade: NodeCascade, style: CSSStyleDeclaration, attributeName: string, type: CSSType,
      sccRecord = new SCCRecord()): string|null {
    if (type.isCSSTokens) {
      const value = this.#attributeValueWithSubstitutions(nodeCascade, style, attributeName, sccRecord);
      if (value !== null && localEvalCSS(value, type.type) !== null) {
        return value;
      }
      return null;
    }
    return this.#attributeValueAsType(style, attributeName, type.type);
  }

  #walkTree(
      outerNodeCascade: NodeCascade, ast: SyntaxTree, parentStyle: CSSStyleDeclaration, substitutionName: string,
      sccRecord: SCCRecord, declaration?: CSSValueSource): CSSVariableValue|CSSAttributeValue|null {
    const record = sccRecord.add(outerNodeCascade, substitutionName);
    const computedCSSVariablesMap = this.#computedCSSVariables;
    const innerNodeCascade = this.#styleToNodeCascade.get(parentStyle);

    // While computing CSS variable and attribute values we need to detect declaration cycles. Every declaration on the cycle is
    // invalid. However, var()s outside of the cycle that reference a property on the cycle are not automatically
    // invalid, but rather use the fallback value. We use a version of Tarjan's algorithm to detect cycles, which are
    // SCCs on the custom property dependency graph. Computing variable values is DFS. When encountering a previously
    // unseen variable, we record its discovery time. We keep a stack of visited variables and detect cycles when we
    // find a reference to a variable already on the stack. For each node we also keep track of the "root" of the
    // corresponding SCC, which is the node in that component with the smallest discovery time. This is determined by
    // bubbling up the minimum discovery time whenever we close a cycle.
    const matching = PropertyParser.BottomUpTreeMatching.walk(ast, [
      new BaseVariableMatcher(match => {
        const {value, mayFallback} = recurseWithCycleDetection(
            match.name, nodeCascade => this.#computeCSSVariable(nodeCascade, match.name, sccRecord)?.value ?? null);
        if (!mayFallback || value !== null) {
          return value;
        }

        // Variable reference is not resolved, use the fallback.
        if (!match.fallback) {
          return null;
        }
        return evaluateFallback(match.fallback, match.matching);
      }),
      new EnvFunctionMatcher(this.#matchedStyles),
      new AttributeMatcher(
          this.#matchedStyles, parentStyle,
          match => {
            const recordName = `attr(${match.name})`;
            let attributeValue = null;
            if (!match.isCSSTokens) {
              const {value, mayFallback} = recurseWithCycleDetection(
                  recordName, () => this.#attributeValueAsType(parentStyle, match.name, match.cssType()));
              if (value === null && !mayFallback) {
                return null;
              }
              attributeValue = value;
            } else {
              const {value, mayFallback} =
                  recurseWithCycleDetection(recordName,
                                            nodeCascade => this.#attributeValueWithSubstitutions(
                                                nodeCascade, parentStyle, match.name, sccRecord));
              if (value === null && !mayFallback) {
                return null;
              }
              if (value !== null && localEvalCSS(value, match.cssType()) !== null) {
                attributeValue = value;
              }
            }

            if (attributeValue !== null) {
              return attributeValue;
            }
            // Variable reference is not resolved, use the fallback.
            if (!match.fallback || !match.isValidType) {
              // Except in this case, we use the default value for the type.
              return defaultValueForCSSType(match.type);
            }
            return evaluateFallback(match.fallback, match.matching);
          }),
      ...(declaration ? [new ImportantMatcher()] : []),
    ]);
    const decl = PropertyParser.ASTUtils.siblings(PropertyParser.ASTUtils.declValue(matching.ast.tree));
    const declText = decl.length > 0 ? matching.getComputedTextRange(decl[0], decl[decl.length - 1]).trim() : '';
    const hasUnresolvedSubstitutions =
        decl.length > 0 && matching.hasUnresolvedSubstitutionsRange(decl[0], decl[decl.length - 1]);
    const computedText = hasUnresolvedSubstitutions ? null : declText;
    const outerComputedCSSVariables = computedCSSVariablesMap.get(outerNodeCascade);
    if (!outerComputedCSSVariables) {
      return null;
    }

    if (record.isRootEntry) {
      // Variables are kept on the stack until all descendents in the same SCC have been visited. That's the case when
      // completing the recursion on the root of the SCC.
      const scc = sccRecord.finishSCC(record);
      if (scc.length > 1) {
        for (const entry of scc) {
          console.assert(entry.nodeCascade === outerNodeCascade, 'Circles should be within the cascade');
          outerComputedCSSVariables.set(entry.name, null);
        }
        return null;
      }
    }
    if (computedText === null) {
      outerComputedCSSVariables.set(substitutionName, null);
      return null;
    }

    const cssVariableValue = {value: computedText, declaration};
    outerComputedCSSVariables.set(substitutionName, cssVariableValue);
    return cssVariableValue;

    function recurseWithCycleDetection(
        recordName: string, func: (nc: NodeCascade) => string | null): {value: string|null, mayFallback: boolean} {
      if (!innerNodeCascade) {
        return {value: null, mayFallback: false};
      }

      const childRecord = sccRecord.get(innerNodeCascade, recordName);
      if (childRecord) {
        if (sccRecord.isInInProgressSCC(childRecord)) {
          // Cycle detected, update the root.
          record.updateRoot(childRecord);
          return {value: null, mayFallback: false};
        }

        // We've seen the variable before, so we can look up the text directly.
        return {
          value: computedCSSVariablesMap.get(innerNodeCascade)?.get(recordName)?.value ?? null,
          mayFallback: false,
        };
      }

      const value = func(innerNodeCascade);
      // Variable reference is resolved, so return it.
      const newChildRecord = sccRecord.get(innerNodeCascade, recordName);
      // The SCC record for the referenced variable may not exist if the var was already computed in a previous
      // iteration. That means it's in a different SCC.
      newChildRecord && record.updateRoot(newChildRecord);
      return {value, mayFallback: true};
    }

    function evaluateFallback(fallback: CodeMirror.SyntaxNode[], matching: PropertyParser.BottomUpTreeMatching): string|
        null {
      if (fallback.length === 0) {
        return '';
      }
      if (matching.hasUnresolvedSubstitutionsRange(fallback[0], fallback[fallback.length - 1])) {
        return null;
      }
      return matching.getComputedTextRange(fallback[0], fallback[fallback.length - 1]);
    }
  }

  styles(): CSSStyleDeclaration[] {
    return this.#styles;
  }

  propertyState(property: CSSProperty): PropertyState|null {
    this.#ensureInitialized();
    return this.#propertiesState.get(property) || null;
  }

  isPropertyOverriddenByAnimation(property: CSSProperty): boolean {
    this.#ensureInitialized();
    return this.#propertiesOverriddenByAnimation.has(property);
  }

  reset(): void {
    this.#initialized = false;
    this.#propertiesState.clear();
    this.#propertiesOverriddenByAnimation.clear();
    this.#availableCSSVariables.clear();
    this.#computedCSSVariables.clear();
  }

  #ensureInitialized(): void {
    if (this.#initialized) {
      return;
    }
    this.#initialized = true;

    const activeProperties = new Map<string, CSSProperty>();
    for (const nodeCascade of this.#nodeCascades) {
      nodeCascade.computeActiveProperties();
      for (const [property, state] of nodeCascade.propertiesState) {
        if (state === PropertyState.OVERLOADED) {
          this.#propertiesState.set(property, PropertyState.OVERLOADED);
          if (nodeCascade.propertiesOverriddenByAnimation.has(property)) {
            this.#propertiesOverriddenByAnimation.add(property);
          }
          continue;
        }
        const canonicalName = cssMetadata().canonicalPropertyName(property.name);
        if (activeProperties.has(canonicalName)) {
          this.#propertiesState.set(property, PropertyState.OVERLOADED);
          const activeProperty = activeProperties.get(canonicalName);
          if (activeProperty &&
              (activeProperty.ownerStyle.type === Type.Animation ||
               activeProperty.ownerStyle.type === Type.Transition)) {
            this.#propertiesOverriddenByAnimation.add(property);
          }
          continue;
        }
        activeProperties.set(canonicalName, property);
        this.#propertiesState.set(property, PropertyState.ACTIVE);
      }
    }
    // If every longhand of the shorthand is not active, then the shorthand is not active too.
    for (const [canonicalName, shorthandProperty] of activeProperties) {
      const shorthandStyle = shorthandProperty.ownerStyle;
      const longhands = shorthandProperty.getLonghandProperties();
      if (!longhands.length) {
        continue;
      }
      let hasActiveLonghands = false;
      for (const longhand of longhands) {
        const longhandCanonicalName = cssMetadata().canonicalPropertyName(longhand.name);
        const longhandActiveProperty = activeProperties.get(longhandCanonicalName);
        if (!longhandActiveProperty) {
          continue;
        }
        if (longhandActiveProperty.ownerStyle === shorthandStyle) {
          hasActiveLonghands = true;
          break;
        }
      }
      if (hasActiveLonghands) {
        continue;
      }
      activeProperties.delete(canonicalName);
      this.#propertiesState.set(shorthandProperty, PropertyState.OVERLOADED);
    }

    // Work inheritance chain backwards to compute visible CSS Variables.
    const accumulatedCSSVariables = new Map<string, CSSVariableValue|null>();
    for (const rule of this.#registeredProperties) {
      const initialValue = rule.initialValue();
      accumulatedCSSVariables.set(
          rule.propertyName(),
          initialValue !== null ? {value: initialValue, declaration: new CSSValueSource(rule)} : null);
    }
    if (this.#fallbackCascade) {
      this.#fallbackCascade.#ensureInitialized();
      for (const [cascade, available] of this.#fallbackCascade.#availableCSSVariables) {
        this.#availableCSSVariables.set(cascade, available);
      }
      for (const [cascade, computed] of this.#fallbackCascade.#computedCSSVariables) {
        this.#computedCSSVariables.set(cascade, computed);
      }
      for (const [key, value] of this.#fallbackCascade.#availableCSSVariables.get(
               this.#fallbackCascade.#nodeCascades[0]) ??
           []) {
        accumulatedCSSVariables.set(key, value);
      }
    }
    for (let i = this.#nodeCascades.length - 1; i >= 0; --i) {
      const nodeCascade = this.#nodeCascades[i];
      const variableNames = [];
      for (const entry of nodeCascade.activeProperties.entries()) {
        const propertyName = entry[0];
        const property = entry[1];
        if (propertyName.startsWith('--')) {
          accumulatedCSSVariables.set(propertyName, {value: property.value, declaration: new CSSValueSource(property)});
          variableNames.push(propertyName);
        }
      }
      const availableCSSVariablesMap = new Map(accumulatedCSSVariables);
      const computedVariablesMap = new Map();
      this.#availableCSSVariables.set(nodeCascade, availableCSSVariablesMap);
      this.#computedCSSVariables.set(nodeCascade, computedVariablesMap);
      for (const variableName of variableNames) {
        const prevValue = accumulatedCSSVariables.get(variableName);
        accumulatedCSSVariables.delete(variableName);
        const computedValue = this.#computeCSSVariable(nodeCascade, variableName);
        if (prevValue && computedValue?.value === prevValue.value) {
          computedValue.declaration = prevValue.declaration;
        }
        accumulatedCSSVariables.set(variableName, computedValue);
      }
    }
  }
}

export const enum PropertyState {
  ACTIVE = 'Active',
  OVERLOADED = 'Overloaded',
}

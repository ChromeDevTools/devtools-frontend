// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

/*
 * Copyright (C) 2007 Apple Inc.  All rights reserved.
 * Copyright (C) 2009 Joseph Pecoraro
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions
 * are met:
 *
 * 1.  Redistributions of source code must retain the above copyright
 *     notice, this list of conditions and the following disclaimer.
 * 2.  Redistributions in binary form must reproduce the above copyright
 *     notice, this list of conditions and the following disclaimer in the
 *     documentation and/or other materials provided with the distribution.
 * 3.  Neither the name of Apple Computer, Inc. ("Apple") nor the names of
 *     its contributors may be used to endorse or promote products derived
 *     from this software without specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY APPLE AND ITS CONTRIBUTORS "AS IS" AND ANY
 * EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
 * WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL APPLE OR ITS CONTRIBUTORS BE LIABLE FOR ANY
 * DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES
 * (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
 * LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND
 * ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
 * (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF
 * THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */

import '../../ui/components/tooltips/tooltips.js';
import '../../ui/kit/kit.js';
import '../../ui/legacy/legacy.js';

import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import * as Protocol from '../../generated/protocol.js';
import * as Badges from '../../models/badges/badges.js';
import * as Bindings from '../../models/bindings/bindings.js';
import * as Elements from '../../models/elements/elements.js';
import * as Buttons from '../../ui/components/buttons/buttons.js';
import * as Tooltips from '../../ui/components/tooltips/tooltips.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';
import {Directives, html, type LitTemplate, nothing, render} from '../../ui/lit/lit.js';
import * as SettingsUI from '../../ui/settings/settings.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';
import * as PanelsCommon from '../common/common.js';

import * as ElementsComponents from './components/components.js';
import {formatSpecificitySummary, getSpecificityBreakdownLines} from './CSSSpecificityBreakdown.js';
import {ElementsPanel} from './ElementsPanel.js';
import stylePropertiesTreeOutlineStyles from './stylePropertiesTreeOutline.css.js';
import {
  type Context,
  GhostStylePropertyTreeElement,
  handleVarDefinitionActivate,
  type StylePropertyData,
  StylePropertyTreeElement,
} from './StylePropertyTreeElement.js';
import type {StylesContainer} from './StylesContainer.js';

const UIStrings = {
  /**
   * @description Tooltip text that appears when hovering over the add button in the Styles tab of the Elements panel.
   */
  insertStyleRuleBelow: 'Insert style rule below',
  /**
   * @description Text in the Styles tab of the Elements panel.
   */
  constructedStylesheet: 'constructed stylesheet',
  /**
   * @description Text in the Styles tab of the Elements panel.
   */
  userAgentStylesheet: 'user agent stylesheet',
  /**
   * @description Text in the Styles tab of the Elements panel.
   */
  injectedStylesheet: 'injected stylesheet',
  /**
   * @description Text in the Styles tab of the Elements panel.
   */
  viaInspector: 'via inspector',
  /**
   * @description Text in the Styles tab of the Elements panel.
   */
  styleAttribute: '`style` attribute',
  /**
   * @description Text in the Styles tab of the Elements panel.
   * @example {html} PH1
   */
  sattributesStyle: '{PH1}[Attributes Style]',
  /**
   * @description Show all button text content in the Styles tab of the Elements panel.
   * @example {3} PH1
   */
  showAllPropertiesSMore: 'Show all properties ({PH1} more)',
  /**
   * @description Text in the DOM tree of the Elements panel, copy should be used as a verb.
   */
  copySelector: 'Copy `selector`',
  /**
   * @description A context menu item in the Styles tab of the Elements panel to copy CSS rule.
   */
  copyRule: 'Copy rule',
  /**
   * @description A context menu item in the Styles tab of the Elements panel to copy all CSS declarations.
   */
  copyAllDeclarations: 'Copy all declarations',
  /**
   * @description Text that is announced by the screen reader when the user focuses on an input field for editing the name of a CSS selector in the Styles tab of the Elements panel.
   */
  cssSelector: '`CSS` selector',
  /**
   * @description Accessibility label for the button that expands a collapsed CSS rule in the Styles tab.
   */
  expandCollapsedRule: 'Expand collapsed rule',
  /**
   * @description Accessibility label for the button that collapses an expanded CSS rule in the Styles tab.
   */
  collapseExpandedRule: 'Collapse expanded rule',
  /**
   * @description Text displayed next to a CSS rule that was previously matched but no longer is.
   */
  notMatching: 'This rule doesn’t currently match the selected element',
} as const;

const str_ = i18n.i18n.registerUIStrings('panels/elements/StylePropertiesSection.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
const {widget, widgetRef} = UI.Widget;
const {classMap, ifDefined, ref, repeat, styleMap} = Directives;

/**
 * Passed to `widgetRef` so that the views create the widgets of the ancestor
 * rules eagerly, and the widgets render while the section is not in the DOM.
 */
const createEagerly = (): void => {};

const STYLE_TAG = '<style>';
const DEFAULT_MAX_PROPERTIES = 50;

/**
 * Returns whether a Styles pane filter regex matches a formatted CSS `@layer`
 * name, or the `@layer <name>` form when the pattern includes `@`.
 */
export function matchesLayerFilter(layerName: string, regex: RegExp): boolean {
  if (!layerName) {
    return false;
  }
  return regex.test(layerName) || (regex.source.includes('@') && !regex.test(' ') && regex.test(`@layer ${layerName}`));
}

export interface ActiveAiSuggestionProperty {
  name: string;
  value: string;
}

export interface ActiveAiSuggestion {
  text: string;
  properties: ActiveAiSuggestionProperty[];
  cursorPosition: number;
  clearCachedRequest?: () => void;
  cssProperty: SDK.CSSProperty.CSSProperty;
}

/**
 * An at-rule, such as `@media` or `@container`, that contains the rule that a
 * section shows.
 */
/**
 * A simple selector of a rule, or of the parent rule of a nested rule.
 */
export interface SelectorData {
  text: string;
  matches: boolean;
  filterMatch: boolean;
  specificity?: Protocol.CSS.Specificity;
  tooltipId?: string;
}

// clang-format off
const renderSelectors =
    (selectors: SelectorData[], onNavigateSelector?: (index: number) => boolean): LitTemplate => html`${
  selectors.map((selector, index) => html`${index > 0 ? ', ' : nothing}<span class=${classMap({
    'simple-selector': true,
    'selector-matches': selector.matches,
    'filter-match': selector.filterMatch,
  })} aria-details=${ifDefined(selector.tooltipId)} @click=${onNavigateSelector ? (event: MouseEvent) => {
    if (UI.KeyboardShortcut.KeyboardShortcut.eventHasCtrlEquivalentKey(event) && onNavigateSelector(index)) {
      event.consume(true);
    }
  } : nothing}>${selector.text}</span>`)}`;

const renderSpecificityTooltips = (selectors: SelectorData[]): LitTemplate => html`${
  repeat(selectors, (selector, index) => selector.tooltipId ?? index, selector => {
    if (!selector.tooltipId || !selector.specificity) {
      return nothing;
    }
    const specificitySummary = formatSpecificitySummary(selector.specificity);
    const breakdownLines = getSpecificityBreakdownLines(selector.specificity);
    return html`
      <devtools-tooltip id=${selector.tooltipId} class="styles-specificity-tooltip" variant="rich" hover-delay="500"
          jslogContext="elements.css-selector-specificity">${breakdownLines.length > 0 ? html`
        <details class="selector-specificity-tooltip-disclosure">
          <summary>${specificitySummary}</summary>
          <ul class="selector-specificity-tooltip-list">
            ${breakdownLines.map(line => html`<li>${line}</li>`)}
          </ul>
        </details>` : html`
        <div class="selector-specificity-tooltip-summary">${specificitySummary}</div>`}
      </devtools-tooltip>`;
  })}`;
// clang-format on

export interface AncestorQuery {
  type: 'query';
  data: ElementsComponents.CSSQuery.CSSQueryData;
  styleQueryContext?: ElementsComponents.CSSQuery.StyleQueryContext;
}

/**
 * A parent style rule of a nested rule, which is shown with its selectors.
 */
export interface AncestorParentRule {
  type: 'parent-rule';
  selectors: SelectorData[];
  onMouseEnter: () => void;
}

/**
 * A parent style rule of a nested rule, which is shown with its nesting
 * selector text when the parent rule is not available.
 */
export interface AncestorNestingRule {
  type: 'nesting';
  text: string;
  onMouseEnter: () => void;
}

export type AncestorRule = AncestorQuery|AncestorParentRule|AncestorNestingRule;

/**
 * The container element of a container query, which is shown above the
 * ancestor rules.
 */
export interface QueryContainerItem {
  data: ElementsComponents.QueryContainer.QueryContainerData;
  onQueriedSizeRequested: (updateDetails: (details: SDK.CSSContainerQuery.ContainerQueriedSizeDetails) => void) => void;
}

// clang-format off
const renderIndent = (indent: string, nestingLevel: number, slot?: string): LitTemplate =>
    html`<span class="styles-clipboard-only" slot=${ifDefined(slot)}>${indent.repeat(nestingLevel)}</span>`;

const renderCollapseIcon = (
    collapsed: boolean, propertiesId: string, onToggleCollapsed: () => void, slot?: string): LitTemplate => html`
  <devtools-icon class="section-collapse-icon" slot=${ifDefined(slot)}
      name=${collapsed ? 'triangle-right' : 'triangle-down'} role="button" tabindex="0"
      aria-controls=${propertiesId} aria-expanded=${collapsed ? 'false' : 'true'}
      aria-label=${collapsed ? i18nString(UIStrings.expandCollapsedRule) :
                               i18nString(UIStrings.collapseExpandedRule)}
      @click=${(event: Event) => {
        event.consume(true);
        onToggleCollapsed();
      }}
      @keydown=${(event: KeyboardEvent) => {
        if (!event.isComposing && Platform.KeyboardUtilities.isEnterOrSpaceKey(event)) {
          event.consume(true);
          onToggleCollapsed();
        }
      }}></devtools-icon>`;

const renderStatusIcon = (inactive: boolean): LitTemplate => html`
  <devtools-icon class="styles-section-status medium" ?hidden=${!inactive}
      name="warning" title=${ifDefined(inactive ? i18nString(UIStrings.notMatching) : undefined)}>
  </devtools-icon>`;

const renderAncestorRuleItem = (
    rule: AncestorRule, nestingLevel: number, isLast: boolean, indent: string, isImplicitNestedRule: boolean,
    collapsed: boolean, inactive: boolean, propertiesId: string, onToggleCollapsed: () => void,
    onSelectorMouseLeave: () => void): LitTemplate => {
  // The header of a nested rule without a selector is shown in its last ancestor rule.
  const hasIcons = isLast && isImplicitNestedRule;
  const icons = hasIcons ?
      html`${renderCollapseIcon(collapsed, propertiesId, onToggleCollapsed, 'indent')}${renderStatusIcon(inactive)}` :
      nothing;
  const style = styleMap({paddingLeft: `${nestingLevel}ch`});
  switch (rule.type) {
    case 'query':
      return html`
        <devtools-widget class=${classMap({'css-query': true, 'has-collapse-icon': hasIcons})} style=${style}
            ${widget(ElementsComponents.CSSQuery.CSSQuery, {data: rule.data, styleQueryContext: rule.styleQueryContext})}
            ${widgetRef(ElementsComponents.CSSQuery.CSSQuery, createEagerly)}>
          ${renderIndent(indent, nestingLevel, 'indent')}${icons}
        </devtools-widget>`;
    case 'parent-rule':
      return html`
        <div class=${classMap({'has-collapse-icon': hasIcons})} style=${style}>
          ${renderIndent(indent, nestingLevel, 'indent')}
          <span class="selector" @mouseenter=${rule.onMouseEnter} @mouseleave=${onSelectorMouseLeave}>${
            renderSelectors(rule.selectors)}</span>
          <span>${renderSpecificityTooltips(rule.selectors)}</span>
          <span class="sidebar-pane-open-brace">${' {'}</span>${icons}
        </div>`;
    case 'nesting':
      return html`
        <div class=${classMap({'has-collapse-icon': hasIcons})} style=${style}
            @mouseenter=${rule.onMouseEnter} @mouseleave=${onSelectorMouseLeave}>
          ${renderIndent(indent, nestingLevel, 'indent')}${rule.text}${icons}
        </div>`;
    default:
      Platform.assertNever(rule, `Unhandled ancestor rule: ${JSON.stringify(rule)}`);
  }
};

const renderAncestorListContent = (
    ancestorRulesKey: number, queryContainers: QueryContainerItem[], ancestorRules: AncestorRule[], indent: string,
    isImplicitNestedRule: boolean, collapsed: boolean, inactive: boolean, propertiesId: string,
    onToggleCollapsed: () => void, onSelectorMouseLeave: () => void): LitTemplate =>
    html`${repeat([ancestorRulesKey], key => key, () => html`${
      repeat(queryContainers, container => container, container => html`
        <devtools-widget @queriedsizerequested=${(event: Event) => {
              const queryContainer =
                  event.currentTarget instanceof HTMLElement ? UI.Widget.Widget.get(event.currentTarget) : undefined;
              if (queryContainer instanceof ElementsComponents.QueryContainer.QueryContainer) {
                container.onQueriedSizeRequested(details => queryContainer.updateContainerQueriedSizeDetails(details));
              }
            }}
            ${widget(ElementsComponents.QueryContainer.QueryContainer, {data: container.data})}
            ${widgetRef(ElementsComponents.QueryContainer.QueryContainer, createEagerly)}></devtools-widget>`)}${
      ancestorRules.map((rule, index) => renderAncestorRuleItem(
          rule, index, index === ancestorRules.length - 1, indent, isImplicitNestedRule, collapsed, inactive,
          propertiesId, onToggleCollapsed, onSelectorMouseLeave))}`)}`;

const renderClosingBracesContent = (
    ancestorRules: AncestorRule[], indent: string, isImplicitNestedRule: boolean): LitTemplate => {
  const closingBraceLevels = ancestorRules.map((_rule, index) => ancestorRules.length - 1 - index);
  return html`${closingBraceLevels.map((nestingLevel, index) => html`
    <div class=${classMap({'sidebar-pane-closing-brace': index === 0 && isImplicitNestedRule})}
        style=${styleMap({paddingLeft: `${nestingLevel}ch`})}>${renderIndent(indent, nestingLevel, 'indent')}}</div>`)}`;
};
// clang-format on

// clang-format off
const renderSelectorContainerContent = (
    indent: string, nestingLevel: number, isImplicitNestedRule: boolean, collapsed: boolean, inactive: boolean,
    propertiesId: string, selectorClass: string, selectorKey: number, selectorText: string,
    selectors: SelectorData[]|null, hasHeaderText: boolean, onToggleCollapsed: () => void,
    onSelectorMouseEnter: () => void, onSelectorMouseLeave: () => void,
    onSelectorClick: (navigateSelectorIndex?: number) => boolean): LitTemplate => html`
  <div class="selector-container">
    ${renderIndent(indent, nestingLevel)}
    ${isImplicitNestedRule ? nothing : renderCollapseIcon(collapsed, propertiesId, onToggleCollapsed)}
    ${repeat([selectorKey], key => key, () => html`
      <span class=${selectorClass} aria-label=${i18nString(UIStrings.cssSelector)}
          jslog=${VisualLogging.cssRuleHeader('selector').track({click: true, change: true})}
          @mouseenter=${onSelectorMouseEnter} @mouseleave=${onSelectorMouseLeave}
          @click=${(event: MouseEvent) => {
            if (onSelectorClick()) {
              event.consume(true);
            }
          }}>${selectors ? renderSelectors(selectors, onSelectorClick) : selectorText}</span>
      <span>${selectors ? renderSpecificityTooltips(selectors) : nothing}</span>`)}
    ${isImplicitNestedRule ? nothing : renderStatusIcon(inactive)}
    ${isImplicitNestedRule ? nothing : html`
      <span class="sidebar-pane-open-brace">${hasHeaderText ? ' {' : '{'}</span>`}
  </div>`;

const renderNewRuleToolbarContent = (showNewRuleButton: boolean, onNewRule: () => void): LitTemplate =>
    showNewRuleButton ? html`
      <devtools-toolbar class="sidebar-pane-section-toolbar new-rule-toolbar" aria-hidden="true">
        <devtools-button class="toolbar-button" tabindex="-1"
            .title=${i18nString(UIStrings.insertStyleRuleBelow)}
            .accessibleLabel=${i18nString(UIStrings.insertStyleRuleBelow)}
            .iconName=${'plus'} .variant=${Buttons.Button.Variant.ICON} .size=${Buttons.Button.Size.MICRO}
            .jslogContext=${'elements.new-style-rule'}
            @click=${(event: Event) => {
              event.consume();
              onNewRule();
            }}></devtools-button>
      </devtools-toolbar>` : nothing;
// clang-format on

export type SectionClickTarget =
    |{type: 'header'}|{type: 'after-property', propertyIndex: number}|{type: 'before-properties'}|{type: 'empty-space'};

export interface ViewInput {
  ariaLabel: string;
  navigable: boolean;
  editable: boolean;
  inactive: boolean;
  hovered: boolean;
  collapsible: boolean;
  collapsed: boolean;
  visible: boolean;
  blank: boolean;
  onKeyDown: (key: string, shiftKey: boolean, onSection: boolean) => boolean;
  onCopySelector: () => void;
  onCopyRule: () => void;
  onCopyAllDeclarations: () => void;
  onMouseDown: () => void;
  onSectionClick: (target: SectionClickTarget) => 'none' | 'consume' | 'consume-prevent-default';
  onMouseMove: (hasCtrlOrMeta: boolean, pageX: number, pageY: number) => void;
  onMouseLeave: () => void;
  ruleOrigin: LitTemplate;
  /** Changes when the ancestor rules are rebuilt, so that their widgets are recreated. */
  ancestorRulesKey: number;
  queryContainers: QueryContainerItem[];
  ancestorRules: AncestorRule[];
  indent: string;
  nestingLevel: number;
  hasHeaderText: boolean;
  hasRule: boolean;
  /** Whether the rule is a nested rule without a selector, whose header is shown in the ancestor rules. */
  isImplicitNestedRule: boolean;
  selectorClass: string;
  /** Changes when the selector stops being edited, so that the edited element is recreated. */
  selectorKey: number;
  selectorText: string;
  selectors: SelectorData[]|null;
  propertiesId: string;
  noAffect: boolean;
  showAllText: string|null;
  showNewRuleButton: boolean;
  onToggleCollapsed: () => void;
  onSelectorMouseEnter: () => void;
  onSelectorMouseLeave: () => void;
  onSelectorClick: (navigateSelectorIndex?: number) => boolean;
  onShowAll: () => void;
  onNewRule: () => void;
}

export interface ViewOutput {
  createPropertiesTreeOutline?: () => UI.TreeOutline.TreeOutlineInShadow;
}

// clang-format off
export const DEFAULT_VIEW = (input: ViewInput, output: ViewOutput, target: HTMLElement): void => {
  const classes = ['styles-section', 'matched-styles', 'monospace'];
  for (const [className, enabled] of Object.entries({
         navigable: input.navigable,
         'read-only': !input.editable,
         'styles-section-inactive': input.inactive,
         'styles-panel-hovered': input.hovered,
         collapsible: input.collapsible,
         collapsed: input.collapsed,
         'blank-section': input.blank,
       })) {
    if (enabled) {
      classes.push(className);
    }
  }

  render(html`
    <div class="styles-section-subtitle">${input.ruleOrigin}</div>
    <div class="ancestor-rule-list">${renderAncestorListContent(
        input.ancestorRulesKey, input.queryContainers, input.ancestorRules, input.indent, input.isImplicitNestedRule,
        input.collapsed, input.inactive, input.propertiesId, input.onToggleCollapsed,
        input.onSelectorMouseLeave)}</div>
    <div class="style-rule" style=${styleMap({paddingLeft: `${input.nestingLevel}ch`})}>
      <div class=${classMap({
             'styles-section-title': true,
             'styles-selector': input.hasRule,
           })}
           ?hidden=${input.isImplicitNestedRule}>${renderSelectorContainerContent(
               input.indent, input.nestingLevel, input.isImplicitNestedRule, input.collapsed, input.inactive,
               input.propertiesId, input.selectorClass, input.selectorKey, input.selectorText, input.selectors,
               input.hasHeaderText, input.onToggleCollapsed, input.onSelectorMouseEnter, input.onSelectorMouseLeave,
               input.onSelectorClick)}</div>
      <div id=${input.propertiesId} class=${classMap({
             'style-properties': true,
             'matched-styles': true,
             monospace: true,
             'read-only': !input.editable,
             'styles-section-inactive': input.inactive,
             'styles-panel-hovered': input.hovered,
             'no-affect': input.noAffect,
           })}
           ?hidden=${input.collapsed}
           ${ref(element => {
             output.createPropertiesTreeOutline = element instanceof HTMLElement ? () => {
               // eslint-disable-next-line @devtools/no-imperative-dom-api
               return new UI.TreeOutline.TreeOutlineInShadow(undefined, element);
             } : undefined;
           })}></div>
      <devtools-button class="styles-show-all" ?hidden=${input.showAllText === null}
          .variant=${Buttons.Button.Variant.OUTLINED} .jslogContext=${'elements.show-all-style-properties'}
          @click=${(event: Event) => {
            event.consume();
            input.onShowAll();
          }}
          @keydown=${(event: KeyboardEvent) => {
            if (!event.isComposing && Platform.KeyboardUtilities.isEnterOrSpaceKey(event)) {
              event.stopImmediatePropagation();
            }
          }}>${input.showAllText ?? nothing}</devtools-button>
      ${input.isImplicitNestedRule ? nothing : html`
        <div class="sidebar-pane-closing-brace">${renderIndent(input.indent, input.nestingLevel)}<span>}</span></div>`}
    </div>
    <div class="ancestor-closing-braces">${renderClosingBracesContent(
        input.ancestorRules, input.indent, input.isImplicitNestedRule)}</div>
    ${renderNewRuleToolbarContent(input.showNewRuleButton, input.onNewRule)}`, target, {
      container: {
        classes,
        attributes: {
          jslog: `${VisualLogging.section('style-properties').track({
            keydown: 'ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Enter|Space',
          })}`,
          'aria-label': input.ariaLabel,
          role: 'listitem',
          tabindex: '-1',
          hidden: !input.visible,
        },
        listeners: {
          keydown: event => {
            const keyboardEvent = event as KeyboardEvent;
            if (keyboardEvent.altKey || keyboardEvent.ctrlKey || keyboardEvent.metaKey || keyboardEvent.isComposing) {
              return;
            }
            if (input.onKeyDown(keyboardEvent.key, keyboardEvent.shiftKey, keyboardEvent.target === target)) {
              keyboardEvent.consume(true);
            }
          },
          contextmenu: event => {
            if (!event.target) {
              return;
            }
            const contextMenu = new UI.ContextMenu.ContextMenu(event);
            contextMenu.clipboardSection().appendItem(
                i18nString(UIStrings.copySelector), input.onCopySelector, {jslogContext: 'copy-selector'});
            contextMenu.clipboardSection().appendItem(
                i18nString(UIStrings.copyRule), input.onCopyRule, {jslogContext: 'copy-rule'});
            contextMenu.clipboardSection().appendItem(
                i18nString(UIStrings.copyAllDeclarations), input.onCopyAllDeclarations,
                {jslogContext: 'copy-all-declarations'});
            void contextMenu.show();
          },
          mousedown: input.onMouseDown,
          click: event => {
            const clickTarget = event.target instanceof Element ? event.target : null;
            let sectionClickTarget: SectionClickTarget;
            if (clickTarget &&
                (clickTarget.classList.contains('header') ||
                 clickTarget.enclosingNodeOrSelfWithClass('ancestor-rule-list'))) {
              sectionClickTarget = {type: 'header'};
            } else {
              const deepTarget = UI.UIUtils.deepElementFromEvent(event);
              const treeElement = deepTarget && UI.TreeOutline.TreeElement.getTreeElementBylistItemNode(deepTarget);
              if (treeElement instanceof StylePropertyTreeElement) {
                sectionClickTarget = {type: 'after-property', propertyIndex: treeElement.property.index};
              } else if (
                  clickTarget &&
                  (clickTarget.classList.contains('selector-container') ||
                   clickTarget.classList.contains('styles-section-subtitle'))) {
                sectionClickTarget = {type: 'before-properties'};
              } else {
                sectionClickTarget = {type: 'empty-space'};
              }
            }
            const action = input.onSectionClick(sectionClickTarget);
            if (action === 'consume-prevent-default') {
              event.consume(true);
            } else if (action === 'consume') {
              event.consume();
            }
          },
          mousemove: event => {
            const mouseEvent = event as MouseEvent;
            input.onMouseMove(
                UI.KeyboardShortcut.KeyboardShortcut.eventHasCtrlEquivalentKey(mouseEvent),
                mouseEvent.pageX,
                mouseEvent.pageY);
          },
          mouseleave: () => input.onMouseLeave(),
        },
      },
    });
};
// clang-format on

export type View = typeof DEFAULT_VIEW;

export interface FunctionConditionViewInput {
  condition: AncestorQuery|null;
  indent: string;
  nestingLevel: number;
}

/**
 * Renders a condition block of a `@function` rule, or the closing brace of
 * the block when `condition` is `null`, into a tree element of the section.
 */
// clang-format off
export const FUNCTION_CONDITION_VIEW = (
    input: FunctionConditionViewInput, _output: undefined, target: HTMLElement): void => {
  // The tree nesting adds the margins, so the indent is only added for the clipboard.
  const indent = html`
    <span class="styles-clipboard-only" slot="indent">${input.indent.repeat(input.nestingLevel)}</span>`;
  render(input.condition ? html`
    <devtools-widget class="css-function-inline-block"
        ${widget(ElementsComponents.CSSQuery.CSSQuery, {data: input.condition.data})}
        ${widgetRef(ElementsComponents.CSSQuery.CSSQuery, createEagerly)}>${indent}</devtools-widget>` : html`
    <div class="css-function-inline-block sidebar-pane-closing-brace">${indent}}</div>`, target);
};
// clang-format on

export type FunctionConditionView = typeof FUNCTION_CONDITION_VIEW;

export class StylePropertiesSection {
  protected stylesContainer: StylesContainer;
  styleInternal: SDK.CSSStyleDeclaration.CSSStyleDeclaration;
  matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles;
  private computedStyles: Map<string, string>|null;
  private parentsComputedStyles: Map<string, string>|null;
  private computedStyleExtraFields: Protocol.CSS.ComputedStyleExtraFields|null;
  editable: boolean;
  private hoverTimer: ReturnType<typeof setTimeout>|null = null;
  private willCauseCancelEditing = false;
  private forceShowAll = false;
  private readonly originalPropertiesCount: number;

  element: HTMLDivElement = document.createElement('div');
  propertiesTreeOutline: UI.TreeOutline.TreeOutlineInShadow;
  private selectedSinceMouseDown: boolean;
  navigable: boolean|null|undefined;
  private hoverableSelectorsMode: boolean;
  #isCollapsed: boolean;
  protected customPopulateCallback: () => void;

  nestingLevel = 0;

  // Used to identify buttons that trigger a flexbox or grid editor.
  nextEditorTriggerButtonIdx = 1;
  private sectionIdx = 0;

  #customHeaderText: string|undefined;
  readonly sectionTooltipIdFactory: Tooltips.Tooltip.IdFactory = new Tooltips.Tooltip.IdFactory();
  #nextStyleTooltipIdIdx = 0;
  #nextBlankPropertyTooltipIdIdx = 0;

  private ghostStyleTreeElements: GhostStylePropertyTreeElement[] = [];
  #activeAiSuggestion?: ActiveAiSuggestion;
  #isInactive = false;
  #manuallyCollapsed = false;
  #isAutoCollapsible = false;
  #lastInheritedNode: SDK.DOMModel.DOMNode|null = null;
  #selectorEditor: UI.InplaceEditor.Controller|null = null;

  readonly #view: View;
  readonly #viewOutput: ViewOutput = {};
  #isConstructing = true;
  readonly #propertiesId = UI.ARIAUtils.nextId('style-properties');
  #ruleOrigin: LitTemplate = nothing;
  #ancestorRules: AncestorRule[] = [];
  #queryContainers: QueryContainerItem[] = [];
  #ancestorRulesKey = 0;
  #styleRuleNestingLevel = 0;
  #selectors: SelectorData[]|null = null;
  #editingSelectorText: string|null = null;
  #selectorKey = 0;
  #isCollapsible = false;
  #visible = true;
  #noAffect = false;
  #showAllText: string|null = null;

  constructor(stylesContainer: StylesContainer, matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles,
              style: SDK.CSSStyleDeclaration.CSSStyleDeclaration, sectionIdx: number,
              computedStyles: Map<string, string>|null, parentsComputedStyles: Map<string, string>|null,
              computedStyleExtraFields: Protocol.CSS.ComputedStyleExtraFields|null, customHeaderText?: string,
              view: View = DEFAULT_VIEW) {
    this.#customHeaderText = customHeaderText;
    this.stylesContainer = stylesContainer;
    this.sectionIdx = sectionIdx;
    this.styleInternal = style;
    this.matchedStyles = matchedStyles;
    this.#lastInheritedNode = matchedStyles.isInherited(style) ? matchedStyles.nodeForStyle(style) : null;
    this.computedStyles = computedStyles;
    this.parentsComputedStyles = parentsComputedStyles;
    this.computedStyleExtraFields = computedStyleExtraFields;
    this.editable = Boolean(style.styleSheetId && style.range);
    this.originalPropertiesCount = style.leadingProperties().length;
    this.customPopulateCallback = () => this.populateStyle(this.styleInternal, this.propertiesTreeOutline);
    this.#view = view;

    const rule = style.parentRule;
    stylesContainer.sectionByElement.set(this.element, this);
    this.selectedSinceMouseDown = false;

    if (rule) {
      if (rule.isUserAgent() || rule.isInjected()) {
        this.editable = false;
      } else if (rule.header) {
        this.navigable = !rule.header.isAnonymousInlineStyleSheet();
      }
    }

    this.hoverableSelectorsMode = false;
    this.#isCollapsed = false;
    this.updateAncestorRuleList();

    this.#performRender();
    this.propertiesTreeOutline =
        // eslint-disable-next-line @devtools/no-imperative-dom-api
        this.#viewOutput.createPropertiesTreeOutline?.() ?? new UI.TreeOutline.TreeOutlineInShadow();
    this.propertiesTreeOutline.setFocusable(false);
    // eslint-disable-next-line @devtools/no-imperative-dom-api
    this.propertiesTreeOutline.registerRequiredCSS(stylePropertiesTreeOutlineStyles);

    this.updateRuleOrigin();
    this.markSelectorMatches();
    this.onpopulate();
    this.#updateCollapsedStateWithoutRender();
    this.#isConstructing = false;
    this.#render();
  }

  #render(): void {
    if (!this.#isConstructing) {
      this.#performRender();
    }
  }

  #performRender(): void {
    const rule = this.styleInternal.parentRule;
    const headerText = this.headerText();
    this.#view({
      ariaLabel: `${headerText}, css selector`,
      navigable: Boolean(this.navigable),
      editable: this.editable,
      inactive: this.#isInactive,
      hovered: this.hoverableSelectorsMode,
      collapsible: this.#isCollapsible,
      collapsed: this.#isCollapsed,
      visible: this.#visible,
      blank: this.isBlankSection(),
      onKeyDown: this.#onKeyDown,
      onCopySelector: this.#onCopySelector,
      onCopyRule: this.#onCopyRule,
      onCopyAllDeclarations: this.#onCopyAllDeclarations,
      onMouseDown: this.#onMouseDown,
      onSectionClick: this.#onSectionClick,
      onMouseMove: this.#onMouseMove,
      onMouseLeave: this.#onMouseLeave,
      ruleOrigin: this.#ruleOrigin,
      ancestorRulesKey: this.#ancestorRulesKey,
      queryContainers: this.#queryContainers,
      ancestorRules:
          this.#ancestorRules.map(ancestorRule => ancestorRule.type === 'parent-rule' ?
                                      {...ancestorRule, selectors: this.#withFilterMatches(ancestorRule.selectors)} :
                                      ancestorRule),
      indent: Common.Settings.Settings.instance().resolve(SDK.SDKSettings.textEditorIndentSettingDescriptor).get(),
      nestingLevel: this.#styleRuleNestingLevel,
      hasHeaderText: headerText.length > 0,
      hasRule: Boolean(rule),
      isImplicitNestedRule: headerText.length === 0 && rule instanceof SDK.CSSRule.CSSStyleRule,
      selectorClass: this.selectorClassName(),
      selectorKey: this.#selectorKey,
      selectorText: this.#editingSelectorText ?? headerText,
      selectors: this.#editingSelectorText === null && this.#selectors ? this.#withFilterMatches(this.#selectors) :
                                                                         null,
      propertiesId: this.#propertiesId,
      noAffect: this.#noAffect,
      showAllText: this.#showAllText,
      showNewRuleButton: rule instanceof SDK.CSSRule.CSSStyleRule,
      onToggleCollapsed: this.#onToggleCollapsed,
      onSelectorMouseEnter: this.#onSelectorMouseEnter,
      onSelectorMouseLeave: this.#onSelectorMouseLeave,
      onSelectorClick: this.#onSelectorClick,
      onShowAll: this.#onShowAll,
      onNewRule: this.#onNewRule,
    },
               this.#viewOutput, this.element);
  }

  readonly #onKeyDown = (key: string, shiftKey: boolean, onSection: boolean): boolean =>
      this.onKeyDown(key, shiftKey, onSection);
  readonly #onCopySelector = (): void => {
    Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(this.headerText());
  };
  readonly #onCopyRule = (): void => {
    Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(this.formatLeadingProperties().ruleText);
  };
  readonly #onCopyAllDeclarations = (): void => {
    Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(
        this.formatLeadingProperties().allDeclarationText);
  };
  readonly #onMouseDown = (): void => this.handleEmptySpaceMouseDown();
  readonly #onSectionClick = (target: SectionClickTarget): 'none'|'consume'|'consume-prevent-default' =>
      this.handleSectionClick(target);
  readonly #onMouseMove = (hasCtrlOrMeta: boolean, pageX: number, pageY: number): void =>
      this.onMouseMove(hasCtrlOrMeta, pageX, pageY);
  readonly #onMouseLeave = (): void => this.onMouseLeave();
  readonly #onShowAll = (): void => this.showAllItems();
  readonly #onNewRule = (): void => this.#handleNewRule();
  readonly #onSelectorClick = (navigateSelectorIndex?: number): boolean =>
      this.handleSelectorClick(navigateSelectorIndex);
  readonly #onSelectorMouseLeave = (): void => this.onMouseOutSelector();
  readonly #onToggleCollapsed = (): void => this.#toggleCollapsed();

  readonly #onSelectorMouseEnter = (): void => {
    if (this.styleInternal.parentRule instanceof SDK.CSSRule.CSSStyleRule) {
      this.onMouseEnterSelector(this.styleInternal.parentRule);
    }
  };
  protected get selectorElement(): HTMLElement {
    return this.element.querySelector<HTMLElement>(`.styles-section-title .${this.selectorClassName()}`) as HTMLElement;
  }

  get showAllButton(): HTMLElement|undefined {
    return this.element.querySelector<HTMLElement>('.styles-show-all') ?? undefined;
  }

  protected selectorClassName(): string {
    return 'selector';
  }

  protected isBlankSection(): boolean {
    return false;
  }

  setVisible(visible: boolean): void {
    this.#visible = visible;
    this.#render();
  }

  protected setRuleOrigin(ruleOrigin: LitTemplate): void {
    this.#ruleOrigin = ruleOrigin;
    this.#render();
  }

  protected setNoAffect(noAffect: boolean): void {
    this.#noAffect = noAffect;
    this.#render();
  }
  setComputedStyles(computedStyles: Map<string, string>|null): void {
    this.computedStyles = computedStyles;
  }

  setParentsComputedStyles(parentsComputedStyles: Map<string, string>|null): void {
    this.parentsComputedStyles = parentsComputedStyles;
  }

  setComputedStyleExtraFields(computedStyleExtraFields: Protocol.CSS.ComputedStyleExtraFields|null): void {
    this.computedStyleExtraFields = computedStyleExtraFields;
  }

  updateAuthoringHint(): void {
    let child = this.propertiesTreeOutline.firstChild();
    while (child) {
      if (child instanceof StylePropertyTreeElement) {
        child.setComputedStyles(this.computedStyles);
        child.setParentsComputedStyles(this.parentsComputedStyles);
        child.updateAuthoringHint();
      }
      child = child.nextSibling;
    }
  }

  setSectionIdx(sectionIdx: number): void {
    this.sectionIdx = sectionIdx;
    this.onpopulate();
  }

  getSectionIdx(): number {
    return this.sectionIdx;
  }

  setInactive(inactive: boolean): void {
    const wasInactive = this.#isInactive;
    this.#isInactive = inactive;
    this.markSelectorMatches();
    if (wasInactive !== inactive) {
      this.#updateCollapsedStateWithoutRender();
    }
    this.#render();
  }

  isInactive(): boolean {
    return this.#isInactive;
  }

  rebuildWithPayload(matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles,
                     style: SDK.CSSStyleDeclaration.CSSStyleDeclaration, computedStyles: Map<string, string>|null,
                     parentsComputedStyles: Map<string, string>|null,
                     computedStyleExtraFields: Protocol.CSS.ComputedStyleExtraFields|null): void {
    this.matchedStyles = matchedStyles;
    this.styleInternal = style;
    this.computedStyles = computedStyles;
    this.parentsComputedStyles = parentsComputedStyles;
    this.computedStyleExtraFields = computedStyleExtraFields;
    this.#lastInheritedNode = matchedStyles.isInherited(style) ? matchedStyles.nodeForStyle(style) : null;
    this.update(true);
  }

  inheritedNode(): SDK.DOMModel.DOMNode|null {
    return this.#lastInheritedNode;
  }

  treeScopeDistance(): number {
    const treeScope = this.styleInternal.parentRule?.treeScope;
    if (!treeScope) {
      return -1;
    }
    return SDK.CSSMatchedStyles.distanceToTreeScope(this.matchedStyles.node(), treeScope);
  }

  static createRuleOriginNode(
      matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles, linkifier: Components.Linkifier.Linkifier,
      rule: SDK.CSSRule.CSSRule|null): LitTemplate {
    if (!rule) {
      return nothing;
    }

    const ruleLocation = StylePropertiesSection.getRuleLocationFromCSSRule(rule);

    const header = rule.header;

    function linkifyRuleLocation(): Node|null {
      if (!rule) {
        return null;
      }
      if (ruleLocation && header &&
          (!header.isAnonymousInlineStyleSheet() ||
           matchedStyles.cssModel().sourceMapManager().sourceMapForClient(header))) {
        return StylePropertiesSection.linkifyRuleLocation(
            matchedStyles.cssModel(), linkifier, rule.header, ruleLocation);
      }
      return null;
    }

    function linkifyNode(label: string): LitTemplate|null {
      if (header?.ownerNode) {
        return html`<devtools-widget ${
            widget(e => new PanelsCommon.DOMLinkifier.DeferredDOMNodeLink(e, header.ownerNode))}>
          ${label}
        </devtools-widget>`;
      }
      if (rule && rule.style.styleSheetId && rule.treeScope) {
        // Make link for adopted stylesheet.
        const ownerNode = new SDK.DOMModel.DeferredDOMNode(rule.cssModelInternal.target(), rule.treeScope);
        // clang-format off
        return html`<devtools-widget ${widget(
            e => new PanelsCommon.DOMLinkifier.DeferredDOMNodeLink(e, ownerNode, undefined, rule.style.styleSheetId))}>
          ${label}
        </devtools-widget>`;
        // clang-format on
      }
      return null;
    }

    if (header?.isMutable && !header.isViaInspector()) {
      const location = header.isConstructedByNew() && !header.sourceMapURL ? null : linkifyRuleLocation();
      if (location) {
        return html`${location}`;
      }
      const label = header.isConstructedByNew() ? i18nString(UIStrings.constructedStylesheet) : STYLE_TAG;
      const node = linkifyNode(label);
      if (node) {
        return node;
      }
      return html`${label}`;
    }

    const location = linkifyRuleLocation();
    if (location) {
      return html`${location}`;
    }

    if (rule.isUserAgent()) {
      return html`${i18nString(UIStrings.userAgentStylesheet)}`;
    }
    if (rule.isInjected()) {
      return html`${i18nString(UIStrings.injectedStylesheet)}`;
    }
    if (rule.isViaInspector()) {
      return html`${i18nString(UIStrings.viaInspector)}`;
    }

    const node = linkifyNode(STYLE_TAG);
    if (node) {
      return node;
    }

    return nothing;
  }

  protected createRuleOriginNode(
      matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles, linkifier: Components.Linkifier.Linkifier,
      rule: SDK.CSSRule.CSSRule|null): LitTemplate {
    return StylePropertiesSection.createRuleOriginNode(matchedStyles, linkifier, rule);
  }

  private static getRuleLocationFromCSSRule(rule: SDK.CSSRule.CSSRule): TextUtils.TextRange.TextRange|null|undefined {
    let ruleLocation;
    if (rule instanceof SDK.CSSRule.CSSStyleRule) {
      ruleLocation = rule.style.range;
    } else if (rule instanceof SDK.CSSRule.CSSKeyframeRule) {
      ruleLocation = rule.key().range;
    }
    return ruleLocation;
  }

  static tryNavigateToRuleLocation(matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles,
                                   rule: SDK.CSSRule.CSSRule|null): void {
    if (!rule) {
      return;
    }

    const ruleLocation = this.getRuleLocationFromCSSRule(rule);
    const header = rule.header;

    if (ruleLocation && header && !header.isAnonymousInlineStyleSheet()) {
      const matchingSelectorLocation = this.getCSSSelectorLocation(matchedStyles.cssModel(), rule.header, ruleLocation);
      this.revealSelectorSource(matchingSelectorLocation, true);
    }
  }

  protected static linkifyRuleLocation(
      cssModel: SDK.CSSModel.CSSModel, linkifier: Components.Linkifier.Linkifier,
      styleSheetHeader: SDK.CSSStyleSheetHeader.CSSStyleSheetHeader,
      ruleLocation: TextUtils.TextRange.TextRange): Node {
    const matchingSelectorLocation = this.getCSSSelectorLocation(cssModel, styleSheetHeader, ruleLocation);
    return linkifier.linkifyCSSLocation(matchingSelectorLocation);
  }

  private static getCSSSelectorLocation(
      cssModel: SDK.CSSModel.CSSModel, styleSheetHeader: SDK.CSSStyleSheetHeader.CSSStyleSheetHeader,
      ruleLocation: TextUtils.TextRange.TextRange): SDK.CSSModel.CSSLocation {
    const lineNumber = styleSheetHeader.lineNumberInSource(ruleLocation.startLine);
    const columnNumber = styleSheetHeader.columnNumberInSource(ruleLocation.startLine, ruleLocation.startColumn);
    return new SDK.CSSModel.CSSLocation(styleSheetHeader, lineNumber, columnNumber);
  }

  private getFocused(): HTMLElement|null {
    return (this.propertiesTreeOutline.shadowRoot.activeElement as HTMLElement) || null;
  }

  private focusNext(element: HTMLElement): void {
    // Clear remembered focused item (if any).
    const focused = this.getFocused();
    if (focused) {
      focused.tabIndex = -1;
    }

    // Focus the next item and remember it (if in our subtree).
    element.focus();
    if (this.propertiesTreeOutline.shadowRoot.contains(element)) {
      element.tabIndex = 0;
    }
  }

  /**
   * Moves focus between focusable elements inside this rule and returns true
   * when the key event was handled and should be consumed.
   */
  private ruleNavigation(key: 'ArrowLeft'|'ArrowRight'|'ArrowUp'|'ArrowDown', shiftKey: boolean): boolean {
    if (shiftKey) {
      return false;
    }

    const focused = this.getFocused();

    let focusNext: HTMLElement|null = null;
    const focusable =
        Array.from((this.propertiesTreeOutline.shadowRoot.querySelectorAll('[tabindex]') as NodeListOf<HTMLElement>))
            .filter(e => e.checkVisibility());

    if (focusable.length === 0) {
      return false;
    }

    const focusedIndex = focused ? focusable.indexOf(focused) : -1;

    if (key === 'ArrowLeft') {
      focusNext = focusable[focusedIndex - 1] || this.element;
    } else if (key === 'ArrowRight') {
      focusNext = focusable[focusedIndex + 1] || this.element;
    } else if (key === 'ArrowUp' || key === 'ArrowDown') {
      this.focusNext(this.element);
      return false;
    }

    if (focusNext) {
      this.focusNext(focusNext);
      return true;
    }
    return false;
  }

  private onKeyDown(key: string, shiftKey: boolean, onSection: boolean): boolean {
    if (UI.UIUtils.isEditing() || !this.editable) {
      return false;
    }

    // Only handle section-level edit shortcuts when the event originated from
    // the section itself. Child editors dispatch key events that bubble up to
    // the section, and we must not treat those as section shortcuts.
    switch (key) {
      case 'Enter':
      case ' ':
        if (!onSection) {
          return false;
        }
        this.startEditingAtFirstPosition();
        return true;
      case 'ArrowLeft':
      case 'ArrowRight':
      case 'ArrowUp':
      case 'ArrowDown':
        return this.ruleNavigation(key, shiftKey);
      default:
        // Filter out non-printable key strokes.
        if (onSection && key.length === 1) {
          this.addNewBlankProperty(0).startEditingName();
        }
        return false;
    }
  }

  private setSectionHovered(isHovered: boolean): void {
    if (this.hoverableSelectorsMode !== isHovered) {
      this.hoverableSelectorsMode = isHovered;
      this.markSelectorMatches();
      this.#render();
    }
  }

  private onMouseLeave(): void {
    this.setSectionHovered(false);
    this.stylesContainer.setActiveProperty(null);
  }

  private onMouseMove(hasCtrlOrMeta: boolean, pageX: number, pageY: number): void {
    this.setSectionHovered(hasCtrlOrMeta);

    const treeElement = this.propertiesTreeOutline.treeElementFromPoint(pageX, pageY);
    if (treeElement instanceof StylePropertyTreeElement) {
      this.stylesContainer.setActiveProperty((treeElement));
    } else {
      this.stylesContainer.setActiveProperty(null);
    }
    const selection = this.element.getComponentSelection();
    if (!this.selectedSinceMouseDown && selection?.toString()) {
      this.selectedSinceMouseDown = true;
    }
  }

  style(): SDK.CSSStyleDeclaration.CSSStyleDeclaration {
    return this.styleInternal;
  }

  headerText(): string {
    if (this.#customHeaderText) {
      return this.#customHeaderText;
    }
    const node = this.matchedStyles.nodeForStyle(this.styleInternal);
    if (this.styleInternal.type === SDK.CSSStyleDeclaration.Type.Inline) {
      return this.matchedStyles.isInherited(this.styleInternal) ? i18nString(UIStrings.styleAttribute) :
                                                                  'element.style';
    }
    if (this.styleInternal.type === SDK.CSSStyleDeclaration.Type.Transition) {
      return 'transitions style';
    }

    if (this.styleInternal.type === SDK.CSSStyleDeclaration.Type.Animation) {
      return this.styleInternal.animationName() ? `${this.styleInternal.animationName()} animation` : 'animation style';
    }
    if (node && this.styleInternal.type === SDK.CSSStyleDeclaration.Type.Attributes) {
      return i18nString(UIStrings.sattributesStyle, {PH1: node.nodeNameInCorrectCase()});
    }
    if (this.styleInternal.parentRule instanceof SDK.CSSRule.CSSStyleRule) {
      return this.styleInternal.parentRule.selectorText();
    }
    if (this.styleInternal.parentRule instanceof SDK.CSSRule.CSSAtRule) {
      if (this.styleInternal.parentRule.subsection()) {
        return '@' + this.styleInternal.parentRule.subsection();
      }
      const atRule = '@' + this.styleInternal.parentRule.type();
      const name = this.styleInternal.parentRule.name();
      if (name) {
        return atRule + ' ' + name.text;
      }
      return atRule;
    }
    return '';
  }

  private onMouseOutSelector(): void {
    if (this.hoverTimer) {
      clearTimeout(this.hoverTimer);
    }
    SDK.OverlayModel.OverlayModel.hideDOMNodeHighlight(SDK.TargetManager.TargetManager.instance());
  }

  private onMouseEnterSelector(rule: SDK.CSSRule.CSSStyleRule, nestingIndex?: number): void {
    if (this.hoverTimer) {
      clearTimeout(this.hoverTimer);
    }
    const selectorList = rule.constructResolvedSelector(nestingIndex);
    if (!selectorList) {
      return;
    }
    this.hoverTimer = setTimeout(this.highlight.bind(this, undefined, selectorList), 300);
  }

  /**
   * Highlights the DOM node associated with this style section in the page overlay.
   * Use `selectorList` to highlight elements matching a specific parent/ancestor
   * rule or selector.
   *
   * @param mode Highlight mode (defaults to `'all'`).
   * @param selectorList Parent selector string to highlight.
   */
  highlight(mode: string|undefined = 'all', selectorList: string): void {
    SDK.OverlayModel.OverlayModel.hideDOMNodeHighlight(SDK.TargetManager.TargetManager.instance());
    const node = this.stylesContainer.node();
    if (!node) {
      return;
    }
    node.domModel().overlayModel().highlightInOverlay({node, selectorList}, mode);
  }

  firstSibling(): StylePropertiesSection|null {
    const parent = this.element.parentElement;
    if (!parent) {
      return null;
    }

    let childElement: (ChildNode|null) = parent.firstChild;
    while (childElement) {
      const childSection = this.stylesContainer.sectionByElement.get(childElement);
      if (childSection) {
        return childSection;
      }
      childElement = childElement.nextSibling;
    }

    return null;
  }

  findCurrentOrNextVisible(willIterateForward: boolean, originalSection?: StylePropertiesSection):
      StylePropertiesSection|null {
    if (!this.isHidden()) {
      return this;
    }
    if (this === originalSection) {
      return null;
    }
    if (!originalSection) {
      originalSection = this;
    }
    let visibleSibling: (StylePropertiesSection|null)|null = null;
    const nextSibling = willIterateForward ? this.nextSibling() : this.previousSibling();
    if (nextSibling) {
      visibleSibling = nextSibling.findCurrentOrNextVisible(willIterateForward, originalSection);
    } else {
      const loopSibling = willIterateForward ? this.firstSibling() : this.lastSibling();
      if (loopSibling) {
        visibleSibling = loopSibling.findCurrentOrNextVisible(willIterateForward, originalSection);
      }
    }

    return visibleSibling;
  }

  lastSibling(): StylePropertiesSection|null {
    const parent = this.element.parentElement;
    if (!parent) {
      return null;
    }

    let childElement: (ChildNode|null) = parent.lastChild;
    while (childElement) {
      const childSection = this.stylesContainer.sectionByElement.get(childElement);
      if (childSection) {
        return childSection;
      }
      childElement = childElement.previousSibling;
    }

    return null;
  }

  nextSibling(): StylePropertiesSection|undefined {
    let curElement: (ChildNode|null)|HTMLDivElement = this.element;
    do {
      curElement = curElement.nextSibling;
    } while (curElement && !this.stylesContainer.sectionByElement.has(curElement));

    if (curElement) {
      return this.stylesContainer.sectionByElement.get(curElement);
    }
    return;
  }

  previousSibling(): StylePropertiesSection|undefined {
    let curElement: (ChildNode|null)|HTMLDivElement = this.element;
    do {
      curElement = curElement.previousSibling;
    } while (curElement && !this.stylesContainer.sectionByElement.has(curElement));

    if (curElement) {
      return this.stylesContainer.sectionByElement.get(curElement);
    }
    return;
  }

  set activeAiSuggestion(activeAiSuggestion: ActiveAiSuggestion|undefined) {
    this.#clearActiveAiSuggestion();
    this.#activeAiSuggestion = activeAiSuggestion;
    if (this.#activeAiSuggestion) {
      this.#renderActiveAiSuggestion();
    }
  }

  get activeAiSuggestion(): ActiveAiSuggestion|undefined {
    return this.#activeAiSuggestion;
  }

  async commitActiveAiSuggestion(): Promise<void> {
    if (!this.#activeAiSuggestion) {
      return;
    }
    const sourceTreeElement = this.#getAiSuggestionSourceTreeElement();
    // Apply everything atomically
    await sourceTreeElement?.commitAiSuggestion(this.#activeAiSuggestion.text);
  }

  #clearActiveAiSuggestion(): void {
    this.#getAiSuggestionSourceTreeElement()?.clearActiveAiSuggestion();
    // Clear existing ghost elements
    for (const ghost of this.ghostStyleTreeElements) {
      this.propertiesTreeOutline.removeChild(ghost);
    }
    this.ghostStyleTreeElements = [];
  }

  #renderActiveAiSuggestion(): void {
    if (!this.#activeAiSuggestion) {
      return;
    }

    const sourceTreeElement = this.#getAiSuggestionSourceTreeElement();
    if (!sourceTreeElement || !this.#activeAiSuggestion.properties.length) {
      return;
    }
    sourceTreeElement.renderActiveAiSuggestion(this.#activeAiSuggestion.properties[0]);

    if (this.#activeAiSuggestion.properties.length <= 1) {
      return;
    }
    const index = this.propertiesTreeOutline.rootElement().children().indexOf(sourceTreeElement);
    const properties = this.#activeAiSuggestion.properties.slice(1);
    for (let i = 0; i < properties.length; i++) {
      const property = properties[i];
      // Create a fake property attached to this style
      const fakeProperty = new SDK.CSSProperty.CSSProperty(
          this.styleInternal,
          this.styleInternal.allProperties().length,
          property.name,
          property.value,
          false,
          false,
          true,
          false,
      );

      const ghost = new GhostStylePropertyTreeElement(this.stylesContainer, this, this.matchedStyles, fakeProperty);
      this.propertiesTreeOutline.insertChild(ghost, index + i + 1);
      this.ghostStyleTreeElements.push(ghost);
    }
  }

  #getAiSuggestionSourceTreeElement(): StylePropertyTreeElement|undefined {
    if (!this.#activeAiSuggestion) {
      return;
    }
    const sourceTreeElement = this.closestPropertyForEditing(this.#activeAiSuggestion.cssProperty.index);
    if (!(sourceTreeElement instanceof StylePropertyTreeElement)) {
      return;
    }
    return sourceTreeElement;
  }

  #handleNewRule(): void {
    const rule = this.styleInternal.parentRule;
    if (!rule?.style.range || !rule.header) {
      return;
    }
    const range =
        TextUtils.TextRange.TextRange.createFromLocation(rule.style.range.endLine, rule.style.range.endColumn + 1);
    this.stylesContainer.addBlankSection(this, rule.header, range);
  }

  styleSheetEdited(edit: SDK.CSSModel.Edit): void {
    const rule = this.styleInternal.parentRule;
    if (rule) {
      rule.rebase(edit);
    } else {
      this.styleInternal.rebase(edit);
    }

    this.updateAncestorRuleList();
    this.updateRuleOrigin();
  }

  protected createAncestorRules(rule: SDK.CSSRule.CSSStyleRule): void {
    let mediaIndex = 0;
    let containerIndex = 0;
    let scopeIndex = 0;
    let supportsIndex = 0;
    let nestingIndex = 0;
    let navigationsIndex = 0;
    this.nestingLevel = 0;
    for (const ruleType of rule.ruleTypes) {
      let ancestorRule: AncestorRule|undefined;
      switch (ruleType) {
        case Protocol.CSS.CSSRuleType.MediaRule:
          ancestorRule = this.createMediaQuery(rule.media[mediaIndex++]);
          break;
        case Protocol.CSS.CSSRuleType.ContainerRule:
          ancestorRule = this.createContainerQuery(rule.containerQueries[containerIndex++], rule.style);
          break;
        case Protocol.CSS.CSSRuleType.ScopeRule:
          ancestorRule = this.createScopeQuery(rule.scopes[scopeIndex++]);
          break;
        case Protocol.CSS.CSSRuleType.SupportsRule:
          ancestorRule = this.createSupportsQuery(rule.supports[supportsIndex++]);
          break;
        case Protocol.CSS.CSSRuleType.StyleRule:
          ancestorRule = this.createNestingRule(rule, nestingIndex++);
          break;
        case Protocol.CSS.CSSRuleType.StartingStyleRule:
          ancestorRule = this.createStartingStyleQuery();
          break;
        case Protocol.CSS.CSSRuleType.NavigationRule:
          ancestorRule = this.createNavigationQuery(rule.navigations[navigationsIndex++]);
          break;
      }
      if (ancestorRule) {
        // The outermost ancestor rule comes first.
        this.#ancestorRules.unshift(ancestorRule);
        this.nestingLevel++;
      }
    }

    if (this.headerText().length === 0) {
      // We reduce one level since no selector means one less pair of braces are added for declarations.
      this.nestingLevel--;
    }
  }

  protected createAtRuleAncestor(rule: SDK.CSSRule.CSSAtRule): void {
    if (rule.subsection()) {
      this.#ancestorRules.unshift({
        type: 'query',
        data: {
          queryPrefix: '@' + rule.type(),
          queryText: rule.name()?.text ?? '',
          jslogContext: 'at-rule-' + rule.type(),
        },
      });
      this.nestingLevel = 1;
    }
  }

  protected maybeCreateAncestorRules(style: SDK.CSSStyleDeclaration.CSSStyleDeclaration): void {
    if (style.parentRule) {
      if (style.parentRule instanceof SDK.CSSRule.CSSStyleRule) {
        this.createAncestorRules(style.parentRule);
      } else if (style.parentRule instanceof SDK.CSSRule.CSSAtRule) {
        this.createAtRuleAncestor(style.parentRule);
      }
      this.#styleRuleNestingLevel = this.nestingLevel;
      this.#render();
    }
  }

  protected createMediaQuery(media: SDK.CSSMedia.CSSMedia): AncestorQuery|undefined {
    // Don't display trivial non-print media types.
    const isMedia = !media.text || !media.text.includes('(') && media.text !== 'print';
    if (isMedia) {
      return;
    }

    let queryPrefix = '';
    let queryText = '';
    let onQueryTextClick;
    switch (media.source) {
      case SDK.CSSMedia.Source.LINKED_SHEET:
      case SDK.CSSMedia.Source.INLINE_SHEET: {
        queryText = `media="${media.text}"`;
        break;
      }
      case SDK.CSSMedia.Source.MEDIA_RULE: {
        queryPrefix = '@media';
        queryText = media.text;
        if (media.styleSheetId) {
          onQueryTextClick = this.handleQueryRuleClick.bind(this, media);
        }
        break;
      }
      case SDK.CSSMedia.Source.IMPORT_RULE: {
        queryText = `@import ${media.text}`;
        break;
      }
    }

    return {
      type: 'query',
      data: {
        queryPrefix,
        queryText,
        onQueryTextClick,
        jslogContext: 'media-query',
      },
    };
  }

  protected createContainerQuery(containerQuery: SDK.CSSContainerQuery.CSSContainerQuery,
                                 style?: SDK.CSSStyleDeclaration.CSSStyleDeclaration): AncestorQuery {
    let onQueryTextClick;
    if (containerQuery.styleSheetId) {
      onQueryTextClick = this.handleQueryRuleClick.bind(this, containerQuery);
    }

    const ancestorQuery: AncestorQuery = {
      type: 'query',
      data: {
        queryPrefix: '@container',
        queryName: containerQuery.textIsConditionText ? undefined : containerQuery.name,
        queryText: containerQuery.text,
        onQueryTextClick,
        onLinkActivate: async(resolvedVariable: string|SDK.CSSMatchedStyles.CSSValueSource): Promise<void> => {
          handleVarDefinitionActivate(resolvedVariable, this.stylesContainer);
        },
        getRegisteredPropertyDetails:
            (variableName: string): ElementsComponents.CSSVariableValueView.RegisteredPropertyDetails | undefined => {
              return this.stylesContainer.getRegisteredPropertyDetails(this.matchedStyles, variableName);
            },
        jslogContext: 'container-query',
      },
    };
    if (style) {
      const tooltipPrefix = this.sectionTooltipIdFactory.subfactory('container', this.nestingLevel);
      const ancestorRulesKey = this.#ancestorRulesKey;
      void containerQuery.getContainerForNode(this.matchedStyles.node().id).then(container => {
        if (container && ancestorRulesKey === this.#ancestorRulesKey) {
          ancestorQuery.styleQueryContext = {
            matchedStyles: this.matchedStyles,
            style,
            containerNode: container.containerNode,
            tooltipPrefix,
          };
          this.#render();
        }
      });
      void this.addContainerForContainerQuery(containerQuery);
    }
    return ancestorQuery;
  }

  protected createSupportsQuery(supports: SDK.CSSSupports.CSSSupports): AncestorQuery|undefined {
    if (!supports.text) {
      return;
    }

    let onQueryTextClick;
    if (supports.styleSheetId) {
      onQueryTextClick = this.handleQueryRuleClick.bind(this, supports);
    }

    return {
      type: 'query',
      data: {
        queryPrefix: '@supports',
        queryText: supports.text,
        onQueryTextClick,
        jslogContext: 'supports',
      },
    };
  }

  protected createNavigationQuery(navigation: SDK.CSSNavigation.CSSNavigation): AncestorQuery|undefined {
    if (!navigation.text) {
      return;
    }

    let onQueryTextClick;
    if (navigation.styleSheetId) {
      onQueryTextClick = this.handleQueryRuleClick.bind(this, navigation);
    }

    return {
      type: 'query',
      data: {
        queryPrefix: '@navigation',
        queryText: navigation.text,
        onQueryTextClick,
        jslogContext: 'navigation',
      },
    };
  }

  protected createScopeQuery(scope: SDK.CSSScope.CSSScope): AncestorQuery {
    let onQueryTextClick;
    if (scope.styleSheetId) {
      onQueryTextClick = this.handleQueryRuleClick.bind(this, scope);
    }

    return {
      type: 'query',
      data: {
        queryPrefix: '@scope',
        queryText: scope.text,
        onQueryTextClick,
        jslogContext: 'scope',
      },
    };
  }

  protected createStartingStyleQuery(): AncestorQuery {
    return {
      type: 'query',
      data: {
        queryPrefix: '@starting-style',
        queryText: '',
        jslogContext: 'starting-style',
      },
    };
  }

  protected createNestingRule(rule: SDK.CSSRule.CSSStyleRule, nestingIndex: number): AncestorParentRule
      |AncestorNestingRule|undefined {
    const nestingSelector = rule.nestingSelectors?.[nestingIndex];
    if (!nestingSelector) {
      return;
    }

    const parentRule = this.matchedStyles.findParentRule(rule, nestingIndex);
    if (parentRule) {
      const matchingSelectorIndexes = this.matchedStyles.getMatchingSelectors(parentRule);
      const matchingSelectors = new Array(parentRule.selectors.length).fill(false) as boolean[];
      for (const matchingIndex of matchingSelectorIndexes) {
        matchingSelectors[matchingIndex] = true;
      }

      return {
        type: 'parent-rule',
        selectors: this.#createSelectorData(parentRule.selectors, matchingSelectors),
        onMouseEnter: () => this.onMouseEnterSelector(parentRule),
      };
    }

    return {
      type: 'nesting',
      text: `${nestingSelector} {`,
      onMouseEnter: () => this.onMouseEnterSelector(rule, nestingIndex),
    };
  }

  private async addContainerForContainerQuery(containerQuery: SDK.CSSContainerQuery.CSSContainerQuery): Promise<void> {
    const ancestorRulesKey = this.#ancestorRulesKey;
    const container = await containerQuery.getContainerForNode(this.matchedStyles.node().id);
    if (!container || ancestorRulesKey !== this.#ancestorRulesKey) {
      return;
    }

    // The container comes before the ancestor rules.
    this.#queryContainers.unshift({
      data: {
        container: container.containerNode,
        queryName: containerQuery.name,
        onContainerLinkClick: () => {
          void ElementsPanel.instance().revealAndSelectNode(
              container.containerNode, {showPanel: true, focusNode: true, highlightInOverlay: false});
          void container.containerNode.scrollIntoView();
        },
      },
      onQueriedSizeRequested: updateDetails => {
        void container.getContainerSizeDetails().then(details => {
          if (details) {
            updateDetails(details);
          }
        });
      },
    });
    this.#render();
  }

  private updateAncestorRuleList(): void {
    ++this.#ancestorRulesKey;
    this.#ancestorRules = [];
    this.#queryContainers = [];
    this.nestingLevel = 0;
    this.maybeCreateAncestorRules(this.styleInternal);
    this.#styleRuleNestingLevel = this.nestingLevel;
    this.#render();
  }

  isPropertyInherited(propertyName: string): boolean {
    if (this.matchedStyles.isInherited(this.styleInternal)) {
      // While rendering inherited stylesheet, reverse meaning of this property.
      // Render truly inherited properties with black, i.e. return them as non-inherited.
      return !SDK.CSSMetadata.cssMetadata().isPropertyInherited(propertyName);
    }
    return false;
  }

  nextEditableSibling(): StylePropertiesSection|null {
    let curSection: (StylePropertiesSection|undefined)|(StylePropertiesSection | null)|this = this;
    do {
      curSection = curSection.nextSibling();
    } while (curSection && !curSection.editable);

    if (!curSection) {
      curSection = this.firstSibling();
      while (curSection && !curSection.editable) {
        curSection = curSection.nextSibling();
      }
    }

    return (curSection?.editable) ? curSection : null;
  }

  previousEditableSibling(): StylePropertiesSection|null {
    let curSection: (StylePropertiesSection|undefined)|(StylePropertiesSection | null)|this = this;
    do {
      curSection = curSection.previousSibling();
    } while (curSection && !curSection.editable);

    if (!curSection) {
      curSection = this.lastSibling();
      while (curSection && !curSection.editable) {
        curSection = curSection.previousSibling();
      }
    }

    return (curSection?.editable) ? curSection : null;
  }

  findProperty(propertyOrName: SDK.CSSProperty.CSSProperty|string): StylePropertyData|undefined {
    return this.propertiesTreeOutline.rootElement().children().findLast(
        (child): child is StylePropertyTreeElement => child instanceof StylePropertyTreeElement &&
            (typeof propertyOrName === 'string' ? child.property.name === propertyOrName :
                                                  child.property === propertyOrName));
  }

  refreshUpdate(editedProperty: StylePropertyData): void {
    this.stylesContainer.refreshUpdate(this, editedProperty);
  }

  updateVarFunctions(editedProperty: StylePropertyData): void {
    if (!editedProperty.property.name.startsWith('--')) {
      return;
    }
    let child = this.propertiesTreeOutline.firstChild();
    while (child) {
      if (child instanceof StylePropertyTreeElement && child !== editedProperty) {
        child.refreshIfComputedValueChanged();
      }
      child = child.traverseNextTreeElement(false /* skipUnrevealed */, null /* stayWithin */, true /* dontPopulate */);
    }
  }

  update(full: boolean): void {
    // Show the header text until markSelectorMatches() renders the selectors.
    this.#selectors = null;
    this.markSelectorMatches();
    if (full) {
      this.onpopulate();
    } else {
      let child = this.propertiesTreeOutline.firstChild();
      while (child && child instanceof StylePropertyTreeElement) {
        child.setOverloaded(this.isPropertyOverloaded(child.property));
        child =
            child.traverseNextTreeElement(false /* skipUnrevealed */, null /* stayWithin */, true /* dontPopulate */);
      }
    }
    this.#updateCollapsedStateWithoutRender();
    this.#render();
  }

  showAllItems(event?: Event): void {
    if (event) {
      event.consume();
    }
    if (this.forceShowAll) {
      return;
    }
    this.forceShowAll = true;
    this.onpopulate();
  }

  onpopulate(): void {
    this.stylesContainer.setActiveProperty(null);
    this.nextEditorTriggerButtonIdx = 1;
    this.#nextStyleTooltipIdIdx = 0;
    this.propertiesTreeOutline.removeChildren();
    this.customPopulateCallback();
  }

  populateStyle(style: SDK.CSSStyleDeclaration.CSSStyleDeclaration, parent: TreeElementParent): void {
    const styleTooltipIdFactory = this.sectionTooltipIdFactory.subfactory('style', this.#nextStyleTooltipIdIdx++);
    let count = 0;
    const properties = style.leadingProperties();
    const maxProperties = DEFAULT_MAX_PROPERTIES + properties.length - this.originalPropertiesCount;

    for (const property of properties) {
      if (!this.forceShowAll && count >= maxProperties) {
        break;
      }
      count++;
      const isShorthand = property.getLonghandProperties().length > 0;
      const inherited = this.isPropertyInherited(property.name);
      const overloaded = this.isPropertyOverloaded(property);
      if (style.parentRule && style.parentRule.isUserAgent() && inherited) {
        continue;
      }
      const item = new StylePropertyTreeElement({
        stylesContainer: this.stylesContainer,
        section: this,
        matchedStyles: this.matchedStyles,
        property,
        isShorthand,
        inherited,
        overloaded,
        newProperty: false,
        styleTooltipIdFactory,
      });
      item.setComputedStyles(this.computedStyles);
      item.setParentsComputedStyles(this.parentsComputedStyles);
      item.setComputedStyleExtraFields(this.computedStyleExtraFields);
      parent.appendChild(item);
    }

    if (count < properties.length) {
      this.#showAllText = i18nString(UIStrings.showAllPropertiesSMore, {PH1: properties.length - count});
    } else {
      this.#showAllText = null;
    }
    this.#render();
  }

  isPropertyOverloaded(property: SDK.CSSProperty.CSSProperty): boolean {
    return this.matchedStyles.propertyState(property) === SDK.CSSMatchedStyles.PropertyState.OVERLOADED;
  }

  updateFilter(): boolean {
    let hasMatchingChild = false;
    this.showAllItems();
    for (const child of this.propertiesTreeOutline.rootElement().children()) {
      if (child instanceof StylePropertyTreeElement) {
        const childHasMatches = child.updateFilter();
        hasMatchingChild = hasMatchingChild || childHasMatches;
      }
    }

    const regex = this.stylesContainer.filterRegex();
    const rule = this.styleInternal.parentRule;
    const matchesLayer = regex !== null && rule instanceof SDK.CSSRule.CSSStyleRule && rule.layers.length > 0 &&
        matchesLayerFilter(SDK.CSSModel.CSSModel.formatLayerName(rule.layers), regex);
    const hideRule = !hasMatchingChild && !matchesLayer && regex !== null &&
        !regex.test(Components.Linkifier.Linkifier.untruncatedTextContent(this.element));
    this.#visible = !hideRule;
    this.#render();
    if (!hideRule && this.styleInternal.parentRule) {
      this.markSelectorHighlights();
    }
    return !hideRule;
  }

  isHidden(): boolean {
    return !this.#visible;
  }

  /**
   * Checks whether the section should be collapsed because it does not
   * contribute any active styles. A section is collapsed when:
   * - It has no leading properties (empty rule), OR
   * - All its leading properties have PropertyState.OVERLOADED
   *
   * Sections containing only user-disabled properties are NOT collapsed,
   * since the user intentionally toggled them off and they should remain visible.
   */
  #shouldCollapse(): boolean {
    if (!Common.Settings.Settings.instance()
             .resolve(SettingsUI.ElementsSettings.collapseNonContributingCSSRulesSettingDescriptor)
             .get()) {
      return false;
    }

    if (this.#isInactive) {
      return true;
    }

    const style = this.styleInternal;
    const properties = style.leadingProperties();

    // Never collapse the element's own inline style section.
    if (style.type === SDK.CSSStyleDeclaration.Type.Inline) {
      return false;
    }

    // Empty rule (e.g. from CSS nesting): collapse.
    if (properties.length === 0) {
      return true;
    }

    // If any property is user-disabled (toggled off via checkbox), do not
    // collapse. The user deliberately disabled them.
    const hasDisabledProperty = properties.some(p => p.disabled);
    if (hasDisabledProperty) {
      return false;
    }

    // If every property is OVERLOADED, collapse.
    const allOverloaded =
        properties.every(p => this.matchedStyles.propertyState(p) === SDK.CSSMatchedStyles.PropertyState.OVERLOADED);
    return allOverloaded;
  }

  #updateCollapsedStateWithoutRender(): void {
    const shouldCollapse = this.#shouldCollapse();
    if (this.#isAutoCollapsible && !shouldCollapse) {
      // Reset manual toggles only when a previously auto-collapsible section
      // stops qualifying for auto-collapse (e.g. becomes contributing again),
      // so manually collapsed inactive rules keep their state when auto-collapse is off.
      this.#manuallyCollapsed = false;
    }
    this.#isAutoCollapsible = shouldCollapse;
    if (this.#manuallyCollapsed) {
      // Preserve user action if they have manually toggled the collapse state.
      this.#isCollapsible = shouldCollapse || this.#isInactive || this.#isCollapsed;
      return;
    }
    // Mark as collapsible so the toggle icon is always shown for
    // sections that can be collapsed, even after manual expansion.
    // Always make it an option to collapse inactive styles.
    this.#isCollapsible = shouldCollapse || this.#isInactive;
    this.#isCollapsed = shouldCollapse;
  }

  updateCollapsedState(): void {
    const wasCollapsible = this.#isCollapsible;
    const wasCollapsed = this.#isCollapsed;
    this.#updateCollapsedStateWithoutRender();
    if (wasCollapsible !== this.#isCollapsible || wasCollapsed !== this.#isCollapsed) {
      this.#render();
    }
  }

  #setCollapsed(collapsed: boolean): void {
    this.#isCollapsed = collapsed;
    this.#render();
  }

  #toggleCollapsed(): void {
    this.#manuallyCollapsed = true;
    this.#setCollapsed(!this.#isCollapsed);
  }

  /**
   * Expand a collapsed section, e.g. when navigating to a property
   * via a var() link.
   */
  expand(): void {
    if (!this.#isCollapsed) {
      return;
    }
    this.#setCollapsed(false);
  }

  isCollapsed(): boolean {
    return this.#isCollapsed;
  }

  markSelectorMatches(): void {
    const rule = this.styleInternal.parentRule;
    if (!rule || !(rule instanceof SDK.CSSRule.CSSStyleRule)) {
      return;
    }

    const matchingSelectorIndexes = this.matchedStyles.getMatchingSelectors(rule);
    const matchingSelectors = (new Array(rule.selectors.length).fill(false) as boolean[]);
    for (const matchingIndex of matchingSelectorIndexes) {
      matchingSelectors[matchingIndex] = true;
    }

    if (this.stylesContainer.isEditingStyle) {
      return;
    }

    this.renderSelectors(rule.selectors, matchingSelectors);
  }

  renderSelectors(selectors: Array<{text: string, specificity?: Protocol.CSS.Specificity}>,
                  matchingSelectors: boolean[]): void {
    this.#selectors = this.#createSelectorData(selectors, matchingSelectors);
    this.#renderSelectorElements();
  }

  #createSelectorData(selectors: Array<{text: string, specificity?: Protocol.CSS.Specificity}>,
                      matchingSelectors: boolean[]): SelectorData[] {
    return selectors.map(
        (selector, index) => ({
          text: selector.text,
          matches: Boolean(matchingSelectors[index]),
          filterMatch: false,
          specificity: selector.specificity,
          tooltipId: selector.specificity ? this.sectionTooltipIdFactory.keyed('specificity-tooltip') : undefined,
        }));
  }

  #withFilterMatches(selectors: SelectorData[]): SelectorData[] {
    const filterRegex = this.stylesContainer.filterRegex();
    return selectors.map(selector => ({...selector, filterMatch: Boolean(filterRegex?.test(selector.text))}));
  }

  #renderSelectorElements(): void {
    this.#render();
  }

  markSelectorHighlights(): void {
    // The view highlights simple selectors matching the active filter.
    this.#render();
  }

  addNewBlankProperty(index: number|
                      undefined = this.propertiesTreeOutline.rootElement().childCount()): StylePropertyTreeElement {
    if (this.#isCollapsed) {
      this.expand();
    }

    const property = this.styleInternal.newBlankProperty(index);
    const item = new StylePropertyTreeElement({
      stylesContainer: this.stylesContainer,
      section: this,
      matchedStyles: this.matchedStyles,
      property,
      isShorthand: false,
      inherited: false,
      overloaded: false,
      newProperty: true,
      styleTooltipIdFactory: this.sectionTooltipIdFactory.subfactory('blank', this.#nextBlankPropertyTooltipIdIdx++),
    });
    this.propertiesTreeOutline.insertChild(item, property.index);
    return item;
  }

  private handleEmptySpaceMouseDown(): void {
    this.willCauseCancelEditing = this.stylesContainer.isEditingStyle;
    this.selectedSinceMouseDown = false;
  }

  private handleSectionClick(target: SectionClickTarget): 'none'|'consume'|'consume-prevent-default' {
    // If collapsed, clicking anywhere on the section should expand it.
    if (this.#isCollapsed) {
      this.#toggleCollapsed();
      return 'consume-prevent-default';
    }

    // `this.willCauseCancelEditing` is a hacky way to understand whether we should
    // create a new property or not on empty space click.
    // For empty space clicks, the order of events are:
    // when there isn't an edit operation going on:
    //     * empty space mousedown -> empty space click
    // when there is an edit operation going on:
    //     * empty space mousedown -> text prompt blur -> empty space click
    // text prompt blur sets the `isEditingStyle` to be `false` in parent pane.
    // If we check `isEditingStyle` inside empty space click handler, it will
    // always say `false` and will always cause a new blank property to be added.
    // Because of this, we're checking and saving whether there is an ongoing
    // edit operation inside empty space mousedown handler.
    if (!this.editable || this.element.hasSelection() || this.willCauseCancelEditing || this.selectedSinceMouseDown) {
      return 'none';
    }

    if (target.type === 'header') {
      return 'consume';
    }
    if (target.type === 'after-property') {
      this.addNewBlankProperty(target.propertyIndex + 1).startEditingName();
    } else if (target.type === 'before-properties') {
      this.addNewBlankProperty(0).startEditingName();
    } else {
      this.addNewBlankProperty().startEditingName();
    }
    return 'consume-prevent-default';
  }

  private handleQueryRuleClick(query: SDK.CSSQuery.CSSQuery, event: Event): void {
    const element = event.currentTarget as Element;
    if (UI.UIUtils.isBeingEdited(element)) {
      return;
    }

    if (UI.KeyboardShortcut.KeyboardShortcut.eventHasCtrlEquivalentKey(event as MouseEvent) && this.navigable) {
      const location = query.rawLocation();
      if (!location) {
        event.consume(true);
        return;
      }
      const uiLocation = Bindings.CSSWorkspaceBinding.CSSWorkspaceBinding.instance().rawLocationToUILocation(location);
      if (uiLocation) {
        void Common.Revealer.reveal(uiLocation);
      }
      event.consume(true);
      return;
    }

    if (!this.editable) {
      return;
    }

    const config = new UI.InplaceEditor.Config(
        this.editingMediaCommitted.bind(this, query), this.editingMediaCancelled.bind(this, element), undefined,
        this.editingMediaBlurHandler.bind(this));
    UI.InplaceEditor.InplaceEditor.startEditing(element, config);

    const selection = element.getComponentSelection();
    if (selection) {
      selection.selectAllChildren(element);
    }
    this.stylesContainer.setEditingStyle(true);
    const parentMediaElement = element.enclosingNodeOrSelfWithClass('query');
    parentMediaElement.classList.add('editing-query');

    event.consume(true);
  }

  private editingMediaFinished(element: Element): void {
    this.stylesContainer.setEditingStyle(false);
    const parentMediaElement = element.enclosingNodeOrSelfWithClass('query');
    parentMediaElement.classList.remove('editing-query');
  }

  private editingMediaCancelled(element: Element): void {
    this.editingMediaFinished(element);
    // Mark the selectors in group if necessary.
    // This is overridden by BlankStylePropertiesSection.
    this.markSelectorMatches();
    const selection = element.getComponentSelection();
    if (selection) {
      selection.collapse(element, 0);
    }
  }

  private editingMediaBlurHandler(): boolean {
    return true;
  }

  private async editingMediaCommitted(
      query: SDK.CSSQuery.CSSQuery,
      element: Element,
      newContent: string,
      _oldContent: string|null,
      _context: Context|undefined,
      _moveDirection: string,
      ): Promise<void> {
    this.stylesContainer.setEditingStyle(false);
    this.editingMediaFinished(element);

    if (newContent) {
      newContent = newContent.trim();
    }

    await this.setQueryText(query, newContent);
  }

  /**
   * Replaces the text of the given at-rule query (`@media`, `@container`,
   * `@supports`, `@scope`, `@navigation`) in the stylesheet, records the
   * change with the change tracker and refreshes the section.
   *
   * @returns whether the stylesheet was updated.
   */
  async setQueryText(query: SDK.CSSQuery.CSSQuery, newContent: string): Promise<boolean> {
    const cssModel = this.stylesContainer.cssModel();
    if (!cssModel || !query.styleSheetId) {
      return false;
    }

    this.stylesContainer.setUserOperation(true);

    const oldQueryText = query.text;
    const range = query.range as TextUtils.TextRange.TextRange;
    let queryType: Elements.StyleChanges.StyleQueryType = '@media';
    let success = false;
    if (query instanceof SDK.CSSContainerQuery.CSSContainerQuery) {
      queryType = '@container';
      if (query.textIsConditionText) {
        success = await cssModel.setContainerQueryConditionText(query.styleSheetId, range, newContent);
      } else {
        success = await cssModel.setContainerQueryText(query.styleSheetId, range, newContent);
      }
    } else if (query instanceof SDK.CSSSupports.CSSSupports) {
      queryType = '@supports';
      success = await cssModel.setSupportsText(query.styleSheetId, range, newContent);
    } else if (query instanceof SDK.CSSScope.CSSScope) {
      queryType = '@scope';
      success = await cssModel.setScopeText(query.styleSheetId, range, newContent);
    } else if (query instanceof SDK.CSSNavigation.CSSNavigation) {
      queryType = '@navigation';
      success = await cssModel.setNavigationText(query.styleSheetId, range, newContent);
    } else {
      success = await cssModel.setMediaText(query.styleSheetId, range, newContent);
    }

    if (success) {
      Elements.StyleChanges.trackStyleQueryChange(
          this.stylesContainer.changeTracker,
          this.stylesContainer.node() ?? this.matchedStyles.node(),
          queryType,
          oldQueryText,
          newContent,
      );
      this.matchedStyles.resetActiveProperties();
      this.stylesContainer.refreshUpdate(this);
    }
    this.stylesContainer.setUserOperation(false);
    this.editingMediaTextCommittedForTest();
    return success;
  }

  private editingMediaTextCommittedForTest(): void {
  }

  private handleSelectorClick(navigateSelectorIndex?: number): boolean {
    if (navigateSelectorIndex !== undefined && this.navigable) {
      this.navigateToSelectorSource(navigateSelectorIndex, true);
      return true;
    }
    if (this.element.hasSelection()) {
      return false;
    }
    if (this.styleInternal.parentRule && !this.isHeaderEditable()) {
      return true;
    }
    this.startEditingAtFirstPosition();
    return true;
  }

  formatLeadingProperties(): {
    allDeclarationText: string,
    ruleText: string,
  } {
    const selectorText = this.headerText();
    const indent = Common.Settings.Settings.instance().resolve(SDK.SDKSettings.textEditorIndentSettingDescriptor).get();

    const style = this.style();
    const lines: string[] = [];

    // Invalid property should also be copied.
    // For example: *display: inline.
    for (const property of style.leadingProperties()) {
      if (property.disabled) {
        lines.push(`${indent}/* ${property.name}: ${property.value}; */`);
      } else {
        lines.push(`${indent}${property.name}: ${property.value};`);
      }
    }

    const allDeclarationText: string = lines.join('\n');
    const ruleText = `${selectorText} {\n${allDeclarationText}\n}`;

    return {
      allDeclarationText,
      ruleText,
    };
  }

  private navigateToSelectorSource(index: number, focus: boolean): void {
    const cssModel = this.stylesContainer.cssModel();
    if (!cssModel) {
      return;
    }
    const rule = (this.styleInternal.parentRule as SDK.CSSRule.CSSStyleRule | null);
    if (!rule?.header) {
      return;
    }
    const header = cssModel.styleSheetHeaderForId(rule.header.id);
    if (!header) {
      return;
    }
    const rawLocation =
        new SDK.CSSModel.CSSLocation(header, rule.lineNumberInSource(index), rule.columnNumberInSource(index));
    StylePropertiesSection.revealSelectorSource(rawLocation, focus);
  }

  private static revealSelectorSource(rawLocation: SDK.CSSModel.CSSLocation, focus: boolean): void {
    const uiLocation = Bindings.CSSWorkspaceBinding.CSSWorkspaceBinding.instance().rawLocationToUILocation(rawLocation);
    if (uiLocation) {
      void Common.Revealer.reveal(uiLocation, !focus);
    }
  }

  isHeaderEditable(): boolean {
    return Boolean(this.styleInternal.parentRule);
  }

  private startEditingAtFirstPosition(): void {
    if (!this.editable) {
      return;
    }

    if (!this.isHeaderEditable()) {
      this.moveEditorFromSelector('forward');
      return;
    }

    this.startEditingSelector();
  }

  startEditingSelector(): void {
    if (!this.isHeaderEditable()) {
      return;
    }
    const element = this.selectorElement;
    if (UI.UIUtils.isBeingEdited(element) || !this.headerText()) {
      return;
    }

    element.scrollIntoViewIfNeeded(false);
    // Reset selector marks in group, and normalize whitespace. The in-place
    // editor changes the content of the element, so it shows plain text until
    // editing ends.
    this.#editingSelectorText = (element.textContent ?? '').replace(/\s+/g, ' ').trim();
    this.#render();

    const config = new UI.InplaceEditor.Config(
        this.editingSelectorCommitted.bind(this), this.editingSelectorCancelled.bind(this), undefined);
    this.#selectorEditor = UI.InplaceEditor.InplaceEditor.startEditing(element, config);

    const selection = element.getComponentSelection();
    if (selection) {
      selection.selectAllChildren(element);
    }
    this.stylesContainer.setEditingStyle(true);
    if (element.classList.contains('simple-selector')) {
      this.navigateToSelectorSource(0, false);
    }
  }

  moveEditorFromSelector(moveDirection: string): void {
    this.markSelectorMatches();

    if (!moveDirection) {
      return;
    }

    if (moveDirection === 'forward') {
      const firstChild = (this.propertiesTreeOutline.firstChild() as StylePropertyTreeElement);
      let currentChild: (StylePropertyTreeElement|null)|StylePropertyTreeElement = firstChild;
      while (currentChild?.inherited()) {
        const sibling: UI.TreeOutline.TreeElement|null = currentChild.nextSibling;
        currentChild = sibling instanceof StylePropertyTreeElement ? sibling : null;
      }
      if (!currentChild) {
        this.addNewBlankProperty().startEditingName();
      } else {
        currentChild.startEditingName();
      }
    } else {
      const previousSection = this.previousEditableSibling();
      if (!previousSection) {
        return;
      }

      previousSection.addNewBlankProperty().startEditingName();
    }
  }

  editingSelectorCommitted(
      _element: Element,
      newContent: string,
      oldContent: string|null,
      _context: Context|undefined,
      moveDirection: string,
      ): void {
    this.editingSelectorEnded();
    if (newContent) {
      newContent = newContent.trim();
    }
    if (newContent === oldContent) {
      this.moveEditorFromSelector(moveDirection);
      return;
    }
    const rule = this.styleInternal.parentRule;
    if (!rule) {
      return;
    }

    function headerTextCommitted(this: StylePropertiesSection): void {
      this.stylesContainer.setUserOperation(false);
      this.moveEditorFromSelector(moveDirection);
      this.editingSelectorCommittedForTest();
    }

    // This gets deleted in finishOperationAndMoveEditor(), which is called both on success and failure.
    this.stylesContainer.setUserOperation(true);
    void this.setHeaderText(rule, newContent).then(headerTextCommitted.bind(this));
  }

  setHeaderText(rule: SDK.CSSRule.CSSRule, newContent: string): Promise<void> {
    function onSelectorsUpdated(this: StylePropertiesSection, rule: SDK.CSSRule.CSSStyleRule, oldSelector: string,
                                success: boolean): Promise<void> {
      if (!success) {
        return Promise.resolve();
      }

      Elements.StyleChanges.trackStyleSelectorChange(
          this.stylesContainer.changeTracker,
          this.stylesContainer.node() ?? this.matchedStyles.node(),
          oldSelector,
          newContent,
      );
      Badges.UserBadges.instance().recordAction(Badges.BadgeAction.CSS_RULE_MODIFIED);
      return this.matchedStyles.recomputeMatchingSelectors(rule).then(updateSourceRanges.bind(this, rule));
    }

    function updateSourceRanges(this: StylePropertiesSection, rule: SDK.CSSRule.CSSStyleRule): void {
      const doesAffectSelectedNode = this.matchedStyles.getMatchingSelectors(rule).length > 0;
      this.setNoAffect(!doesAffectSelectedNode);
      this.matchedStyles.resetActiveProperties();
      this.stylesContainer.refreshUpdate(this);
    }

    if (!(rule instanceof SDK.CSSRule.CSSStyleRule)) {
      return Promise.resolve();
    }
    const oldSelectorRange = rule.selectorRange();
    if (!oldSelectorRange) {
      return Promise.resolve();
    }
    const oldSelector = rule.selectorText();
    this.#customHeaderText = undefined;
    return rule.setSelectorText(newContent).then(onSelectorsUpdated.bind(this, rule, oldSelector));
  }

  protected editingSelectorCommittedForTest(): void {
  }

  protected updateRuleOrigin(): void {
    this.setRuleOrigin(
        this.createRuleOriginNode(this.matchedStyles, this.stylesContainer.linkifier, this.styleInternal.parentRule));
  }

  protected editingSelectorEnded(): void {
    this.#selectorEditor = null;
    this.stylesContainer.setEditingStyle(false);
    if (this.#editingSelectorText !== null) {
      this.#editingSelectorText = null;
      ++this.#selectorKey;
      this.#render();
    }
  }

  editingSelectorCancelled(): void {
    if (this.#selectorEditor && UI.UIUtils.isBeingEdited(this.selectorElement)) {
      const editor = this.#selectorEditor;
      this.#selectorEditor = null;
      editor.cancel();
      return;
    }
    this.editingSelectorEnded();

    // Mark the selectors in group if necessary.
    // This is overridden by BlankStylePropertiesSection.
    this.markSelectorMatches();
  }

  /**
   * A property at or near an index and suitable for subsequent editing.
   * Either the last property, if index out-of-upper-bound,
   * or property at index, if such a property exists,
   * or otherwise, null.
   */
  closestPropertyForEditing(propertyIndex: number): UI.TreeOutline.TreeElement|null {
    const rootElement = this.propertiesTreeOutline.rootElement();
    if (propertyIndex >= rootElement.childCount()) {
      return rootElement.lastChild();
    }
    return rootElement.childAt(propertyIndex);
  }
}

export class BlankStylePropertiesSection extends StylePropertiesSection {
  private normal: boolean;
  private readonly ruleLocation: TextUtils.TextRange.TextRange;
  private readonly styleSheetHeader;

  constructor(
      stylesContainer: StylesContainer, matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles,
      defaultSelectorText: string, styleSheetHeader: SDK.CSSStyleSheetHeader.CSSStyleSheetHeader,
      ruleLocation: TextUtils.TextRange.TextRange, insertAfterStyle: SDK.CSSStyleDeclaration.CSSStyleDeclaration,
      sectionIdx: number) {
    const cssModel = (stylesContainer.cssModel() as SDK.CSSModel.CSSModel);
    const rule = SDK.CSSRule.CSSStyleRule.createDummyRule(cssModel, defaultSelectorText);
    super(stylesContainer, matchedStyles, rule.style, sectionIdx, null, null, null);
    this.normal = false;
    this.ruleLocation = ruleLocation;
    this.styleSheetHeader = styleSheetHeader;
    const locationNode = StylePropertiesSection.linkifyRuleLocation(
        cssModel, this.stylesContainer.linkifier, styleSheetHeader, this.actualRuleLocation());
    this.setRuleOrigin(html`${locationNode}`);
    this.maybeCreateAncestorRules(insertAfterStyle);
  }

  private actualRuleLocation(): TextUtils.TextRange.TextRange {
    const prefix = this.rulePrefix();
    const lines = prefix.split('\n');
    const lastLine = lines[lines.length - 1];
    const editRange = new TextUtils.TextRange.TextRange(0, 0, lines.length - 1, lastLine ? lastLine.length : 0);
    return this.ruleLocation.rebaseAfterTextEdit(TextUtils.TextRange.TextRange.createFromLocation(0, 0), editRange);
  }

  private rulePrefix(): string {
    return this.ruleLocation.startLine === 0 && this.ruleLocation.startColumn === 0 ? '' : '\n\n';
  }

  get isBlank(): boolean {
    return !this.normal;
  }

  protected override isBlankSection(): boolean {
    return this.isBlank;
  }

  override editingSelectorCommitted(
      element: Element, newContent: string, oldContent: string, context: Context|undefined,
      moveDirection: string): void {
    if (!this.isBlank) {
      super.editingSelectorCommitted(element, newContent, oldContent, context, moveDirection);
      return;
    }

    function onRuleAdded(this: BlankStylePropertiesSection, newRule: SDK.CSSRule.CSSStyleRule|null): Promise<void> {
      if (!newRule) {
        this.editingSelectorCancelled();
        this.editingSelectorCommittedForTest();
        return Promise.resolve();
      }
      return this.matchedStyles.addNewRule(newRule, this.matchedStyles.node())
          .then(onAddedToCascade.bind(this, newRule));
    }

    function onAddedToCascade(this: BlankStylePropertiesSection, newRule: SDK.CSSRule.CSSStyleRule): void {
      const doesSelectorAffectSelectedNode = this.matchedStyles.getMatchingSelectors(newRule).length > 0;
      this.makeNormal(newRule);
      Elements.StyleChanges.trackStyleRuleAdded(
          this.stylesContainer.changeTracker,
          this.stylesContainer.node() ?? this.matchedStyles.node(),
          newRule.selectorText(),
      );

      if (!doesSelectorAffectSelectedNode) {
        this.setNoAffect(true);
      }

      this.updateRuleOrigin();

      this.stylesContainer.setUserOperation(false);
      this.editingSelectorEnded();
      if (this.element.parentElement)  // Might have been detached already.
      {
        this.moveEditorFromSelector(moveDirection);
      }
      this.markSelectorMatches();

      this.editingSelectorCommittedForTest();
    }

    if (newContent) {
      newContent = newContent.trim();
    }
    this.stylesContainer.setUserOperation(true);

    const cssModel = this.stylesContainer.cssModel();
    const ruleText = this.rulePrefix() + newContent + ' {}';
    if (cssModel) {
      void cssModel.addRule(this.styleSheetHeader.id, ruleText, this.ruleLocation).then(onRuleAdded.bind(this));
    }
  }

  override editingSelectorCancelled(): void {
    this.stylesContainer.setUserOperation(false);
    if (!this.isBlank) {
      super.editingSelectorCancelled();
      return;
    }

    this.editingSelectorEnded();
    this.stylesContainer.removeSection(this);
  }

  private makeNormal(newRule: SDK.CSSRule.CSSRule): void {
    this.styleInternal = newRule.style;
    // FIXME: replace this instance by a normal StylePropertiesSection.
    this.normal = true;
  }
}

export class RegisteredPropertiesSection extends StylePropertiesSection {
  constructor(
      stylesContainer: StylesContainer, matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles,
      style: SDK.CSSStyleDeclaration.CSSStyleDeclaration, sectionIdx: number, propertyName: string,
      expandedByDefault: boolean) {
    super(stylesContainer, matchedStyles, style, sectionIdx, null, null, null, propertyName);
    if (!expandedByDefault) {
      this.setVisible(false);
    }
  }

  protected override selectorClassName(): string {
    return 'property-registration-key';
  }

  override async setHeaderText(rule: SDK.CSSRule.CSSRule, newContent: string): Promise<void> {
    if (!(rule instanceof SDK.CSSRule.CSSPropertyRule)) {
      return;
    }
    const oldRange = rule.propertyName().range;
    if (!oldRange) {
      return;
    }
    const oldName = rule.propertyName().text;
    if (await rule.setPropertyName(newContent)) {
      Elements.StyleChanges.trackPropertyRuleNameChange(
          this.stylesContainer.changeTracker,
          this.stylesContainer.node() ?? this.matchedStyles.node(),
          oldName,
          newContent,
      );
      this.stylesContainer.forceUpdate();
    }
  }

  override createRuleOriginNode(
      matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles, linkifier: Components.Linkifier.Linkifier,
      rule: SDK.CSSRule.CSSRule|null): LitTemplate {
    if (rule) {
      return super.createRuleOriginNode(matchedStyles, linkifier, rule);
    }
    return html`CSS.registerProperty`;
  }
}

export class FunctionRuleSection extends StylePropertiesSection {
  readonly #conditionView: FunctionConditionView;

  constructor(stylesContainer: StylesContainer, matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles,
              style: SDK.CSSStyleDeclaration.CSSStyleDeclaration, children: SDK.CSSRule.CSSNestedStyle[],
              sectionIdx: number, functionName: string, expandedByDefault: boolean,
              conditionView: FunctionConditionView = FUNCTION_CONDITION_VIEW) {
    super(stylesContainer, matchedStyles, style, sectionIdx, null, null, null, functionName);
    this.#conditionView = conditionView;
    if (!expandedByDefault) {
      this.setVisible(false);
    }
    this.customPopulateCallback = () => this.addChildren(children, this.propertiesTreeOutline);
    this.onpopulate();
  }

  protected override selectorClassName(): string {
    return 'function-key';
  }

  override isHeaderEditable(): boolean {
    return false;
  }

  override moveEditorFromSelector(moveDirection: string): void {
    if (moveDirection !== 'forward') {
      super.moveEditorFromSelector(moveDirection);
      return;
    }
    // The body may start with a condition block whose tree element is not a
    // StylePropertyTreeElement, and the section's own style is a synthetic
    // declaration spanning the whole body. Edit the first declaration, if
    // there is one, instead of adding a blank property.
    const root = this.propertiesTreeOutline.rootElement();
    for (let child = root.firstChild(); child; child = child.traverseNextTreeElement(false, root, true)) {
      if (child instanceof StylePropertyTreeElement) {
        child.startEditingName();
        return;
      }
    }
  }

  createConditionQuery(condition: SDK.CSSRule.CSSNestedStyleCondition): AncestorQuery|undefined {
    if ('media' in condition) {
      return this.createMediaQuery(condition.media);
    }
    if ('container' in condition) {
      return this.createContainerQuery(condition.container);
    }
    if ('supports' in condition) {
      return this.createSupportsQuery(condition.supports);
    }
    if ('navigation' in condition) {
      return this.createNavigationQuery(condition.navigation);
    }
    return;
  }

  #renderCondition(condition: AncestorQuery|null, treeElement: UI.TreeOutline.TreeElement): void {
    this.#conditionView({
      condition,
      indent: Common.Settings.Settings.instance().resolve(SDK.SDKSettings.textEditorIndentSettingDescriptor).get(),
      nestingLevel: this.nestingLevel,
    },
                        undefined, treeElement.listItemElement);
  }

  addChildren(children: SDK.CSSRule.CSSNestedStyle[], parent: TreeElementParent): void {
    for (const child of children) {
      if ('style' in child) {
        this.populateStyle(child.style, parent);
      } else if ('children' in child) {
        const condition = this.createConditionQuery(child);
        let newParent = parent;
        this.nestingLevel++;
        if (condition) {
          // The condition blocks are tree elements of the imperative properties TreeOutline.
          // eslint-disable-next-line @devtools/no-imperative-dom-api
          const treeElement = new UI.TreeOutline.TreeElement();
          this.#renderCondition(condition, treeElement);
          treeElement.setExpandable(true);
          treeElement.setCollapsible(false);
          parent.appendChild(treeElement);
          newParent = treeElement;
        }
        this.addChildren(child.children, newParent);
        if (condition) {
          // eslint-disable-next-line @devtools/no-imperative-dom-api
          const treeElement = new UI.TreeOutline.TreeElement();
          this.#renderCondition(null, treeElement);
          parent.appendChild(treeElement);
        }
        this.nestingLevel--;
      }
    }
  }
}

export class AtRuleSection extends StylePropertiesSection {
  constructor(
      stylesContainer: StylesContainer, matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles,
      style: SDK.CSSStyleDeclaration.CSSStyleDeclaration, sectionIdx: number, expandedByDefault: boolean) {
    super(stylesContainer, matchedStyles, style, sectionIdx, null, null, null);
    if (!expandedByDefault) {
      this.setVisible(false);
    }
  }

  protected override selectorClassName(): string {
    return 'font-palette-values-key';
  }

  override isHeaderEditable(): boolean {
    return false;
  }
}

export class PositionTryRuleSection extends StylePropertiesSection {
  constructor(
      stylesContainer: StylesContainer, matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles,
      style: SDK.CSSStyleDeclaration.CSSStyleDeclaration, sectionIdx: number, active: boolean) {
    super(stylesContainer, matchedStyles, style, sectionIdx, null, null, null);
    this.setNoAffect(!active);
  }

  protected override selectorClassName(): string {
    return 'position-try-values-key';
  }

  override isHeaderEditable(): boolean {
    return false;
  }
}

export class KeyframePropertiesSection extends StylePropertiesSection {
  constructor(
      stylesContainer: StylesContainer, matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles,
      style: SDK.CSSStyleDeclaration.CSSStyleDeclaration, sectionIdx: number) {
    super(stylesContainer, matchedStyles, style, sectionIdx, null, null, null);
  }

  protected override selectorClassName(): string {
    return 'keyframe-key';
  }

  override headerText(): string {
    if (this.styleInternal.parentRule instanceof SDK.CSSRule.CSSKeyframeRule) {
      return this.styleInternal.parentRule.key().text;
    }
    return '';
  }

  override setHeaderText(rule: SDK.CSSRule.CSSRule, newContent: string): Promise<void> {
    function updateSourceRanges(this: KeyframePropertiesSection, oldKey: string, success: boolean): void {
      if (!success) {
        return;
      }
      Elements.StyleChanges.trackKeyframeKeyChange(
          this.stylesContainer.changeTracker,
          this.stylesContainer.node() ?? this.matchedStyles.node(),
          oldKey,
          newContent,
      );
      this.stylesContainer.refreshUpdate(this);
    }

    if (!(rule instanceof SDK.CSSRule.CSSKeyframeRule)) {
      return Promise.resolve();
    }
    const oldRange = rule.key().range;
    if (!oldRange) {
      return Promise.resolve();
    }
    const oldKey = rule.key().text;
    return rule.setKeyText(newContent).then(updateSourceRanges.bind(this, oldKey));
  }

  override isPropertyInherited(_propertyName: string): boolean {
    return false;
  }

  override isPropertyOverloaded(_property: SDK.CSSProperty.CSSProperty): boolean {
    return false;
  }

  override markSelectorHighlights(): void {
  }

  override highlight(): void {
  }
}

export class HighlightPseudoStylePropertiesSection extends StylePropertiesSection {
  override isPropertyInherited(_propertyName: string): boolean {
    // For highlight pseudos, all valid properties are treated as inherited.
    // Note that the meaning is reversed in this context; the result of
    // returning false here is that properties of inherited pseudos will never
    // be shown in the darker style of non-inherited properties.
    return false;
  }
}

interface TreeElementParent {
  appendChild(child: UI.TreeOutline.TreeElement): void;
}

// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
/* eslint-disable @devtools/no-imperative-dom-api */
/* eslint-disable @devtools/no-lit-render-outside-of-view */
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
import '../../ui/legacy/legacy.js';
import '../../ui/components/tooltips/tooltips.js';
import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import * as Badges from '../../models/badges/badges.js';
import * as Bindings from '../../models/bindings/bindings.js';
import * as Elements from '../../models/elements/elements.js';
import * as Buttons from '../../ui/components/buttons/buttons.js';
import * as Tooltips from '../../ui/components/tooltips/tooltips.js';
import { createIcon } from '../../ui/kit/kit.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';
import { Directives, html, nothing, render } from '../../ui/lit/lit.js';
import * as SettingsUI from '../../ui/settings/settings.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';
import * as PanelsCommon from '../common/common.js';
import * as ElementsComponents from './components/components.js';
import { formatSpecificitySummary, getSpecificityBreakdownLines } from './CSSSpecificityBreakdown.js';
import { ElementsPanel } from './ElementsPanel.js';
import stylePropertiesTreeOutlineStyles from './stylePropertiesTreeOutline.css.js';
import { GhostStylePropertyTreeElement, handleVarDefinitionActivate, StylePropertyTreeElement, } from './StylePropertyTreeElement.js';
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
};
const str_ = i18n.i18n.registerUIStrings('panels/elements/StylePropertiesSection.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
const { widget, widgetRef } = UI.Widget;
const { classMap, ifDefined } = Directives;
/**
 * Passed to `widgetRef` so that the views create the widgets of the ancestor
 * rules eagerly, and the widgets render while the section is not in the DOM.
 */
const createEagerly = () => { };
const STYLE_TAG = '<style>';
const DEFAULT_MAX_PROPERTIES = 50;
// clang-format off
export const renderSelectors = (selectors) => html `${selectors.map((selector, index) => html `${index > 0 ? ', ' : nothing}<span class=${classMap({
    'simple-selector': true,
    'selector-matches': selector.matches,
    'filter-match': selector.filterMatch,
})} aria-details=${ifDefined(selector.tooltipId)}>${selector.text}</span>`)}`;
export const renderSpecificityTooltips = (selectors) => html `${selectors.map(selector => {
    if (!selector.tooltipId || !selector.specificity) {
        return nothing;
    }
    const specificitySummary = formatSpecificitySummary(selector.specificity);
    const breakdownLines = getSpecificityBreakdownLines(selector.specificity);
    return html `
      <devtools-tooltip id=${selector.tooltipId} class="styles-specificity-tooltip" variant="rich" hover-delay="500"
          jslogContext="elements.css-selector-specificity">${breakdownLines.length > 0 ? html `
        <details class="selector-specificity-tooltip-disclosure">
          <summary>${specificitySummary}</summary>
          <ul class="selector-specificity-tooltip-list">
            ${breakdownLines.map(line => html `<li>${line}</li>`)}
          </ul>
        </details>` : html `
        <div class="selector-specificity-tooltip-summary">${specificitySummary}</div>`}
      </devtools-tooltip>`;
})}`;
/**
 * Renders a condition block of a `@function` rule, or the closing brace of
 * the block when `condition` is `null`, into a tree element of the section.
 */
// clang-format off
export const FUNCTION_CONDITION_VIEW = (input, _output, target) => {
    // The tree nesting adds the margins, so the indent is only added for the clipboard.
    const indent = html `
    <span class="styles-clipboard-only" slot="indent">${input.indent.repeat(input.nestingLevel)}</span>`;
    render(input.condition ? html `
    <devtools-widget class="css-function-inline-block"
        ${widget(ElementsComponents.CSSQuery.CSSQuery, { data: input.condition.data })}
        ${widgetRef(ElementsComponents.CSSQuery.CSSQuery, createEagerly)}>${indent}</devtools-widget>` : html `
    <div class="css-function-inline-block sidebar-pane-closing-brace">${indent}}</div>`, target);
};
export class StylePropertiesSection {
    stylesContainer;
    styleInternal;
    matchedStyles;
    computedStyles;
    parentsComputedStyles;
    computedStyleExtraFields;
    editable;
    hoverTimer = null;
    willCauseCancelEditing = false;
    forceShowAll = false;
    originalPropertiesCount;
    element;
    #styleRuleElement;
    titleElement;
    propertiesTreeOutline = new UI.TreeOutline.TreeOutlineInShadow();
    showAllButton;
    selectorElement;
    newStyleRuleToolbar;
    selectedSinceMouseDown;
    navigable;
    #selectors = null;
    selectorRefElement;
    hoverableSelectorsMode;
    #isHidden;
    #isCollapsed;
    #collapseIcon = null;
    customPopulateCallback;
    nestingLevel = 0;
    #ancestorRuleListElement;
    #ancestorClosingBracesElement;
    // Used to identify buttons that trigger a flexbox or grid editor.
    nextEditorTriggerButtonIdx = 1;
    sectionIdx = 0;
    #customHeaderText;
    #specificityTooltips;
    sectionTooltipIdFactory = new Tooltips.Tooltip.IdFactory();
    #nextStyleTooltipIdIdx = 0;
    #nextBlankPropertyTooltipIdIdx = 0;
    ghostStyleTreeElements = [];
    #activeAiSuggestion;
    #isInactive = false;
    #manuallyCollapsed = false;
    #statusElement;
    #lastInheritedNode = null;
    constructor(stylesContainer, matchedStyles, style, sectionIdx, computedStyles, parentsComputedStyles, computedStyleExtraFields, customHeaderText) {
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
        const rule = style.parentRule;
        const headerText = this.headerText();
        this.element = document.createElement('div');
        this.element.classList.add('styles-section');
        this.element.classList.add('matched-styles');
        this.element.classList.add('monospace');
        this.element.setAttribute('jslog', `${VisualLogging.section('style-properties').track({
            keydown: 'ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Enter|Space',
        })}`);
        UI.ARIAUtils.setLabel(this.element, `${headerText}, css selector`);
        this.element.tabIndex = -1;
        UI.ARIAUtils.markAsListitem(this.element);
        this.element.addEventListener('keydown', this.onKeyDown.bind(this), false);
        stylesContainer.sectionByElement.set(this.element, this);
        this.#styleRuleElement = this.element.createChild('div', 'style-rule');
        this.#ancestorRuleListElement = document.createElement('div');
        this.#ancestorRuleListElement.classList.add('ancestor-rule-list');
        this.element.prepend(this.#ancestorRuleListElement);
        this.#ancestorClosingBracesElement = document.createElement('div');
        this.#ancestorClosingBracesElement.classList.add('ancestor-closing-braces');
        this.element.append(this.#ancestorClosingBracesElement);
        this.updateAncestorRuleList();
        this.titleElement =
            this.#styleRuleElement.createChild('div', 'styles-section-title ' + (rule ? 'styles-selector' : ''));
        this.propertiesTreeOutline.setFocusable(false);
        this.propertiesTreeOutline.registerRequiredCSS(stylePropertiesTreeOutlineStyles);
        this.propertiesTreeOutline.element.classList.add('style-properties', 'matched-styles', 'monospace');
        this.#styleRuleElement.appendChild(this.propertiesTreeOutline.element);
        this.showAllButton = UI.UIUtils.createTextButton('', this.showAllItems.bind(this), {
            className: 'styles-show-all',
            jslogContext: 'elements.show-all-style-properties',
        });
        this.#styleRuleElement.appendChild(this.showAllButton);
        const indent = Common.Settings.Settings.instance().resolve(SDK.SDKSettings.textEditorIndentSettingDescriptor).get();
        const selectorContainer = document.createElement('div');
        selectorContainer.createChild('span', 'styles-clipboard-only').textContent = indent.repeat(this.nestingLevel);
        selectorContainer.classList.add('selector-container');
        // Collapse/expand toggle icon for rules that can be manually toggled.
        this.#collapseIcon = createIcon('triangle-right', 'section-collapse-icon');
        UI.ARIAUtils.markAsButton(this.#collapseIcon);
        UI.ARIAUtils.setControls(this.#collapseIcon, this.propertiesTreeOutline.element);
        this.#collapseIcon.tabIndex = 0;
        this.#collapseIcon.addEventListener('click', (event) => {
            event.consume(true);
            this.#toggleCollapsed();
        });
        this.#collapseIcon.addEventListener('keydown', (event) => {
            if (!Platform.KeyboardUtilities.isEnterOrSpaceKey(event)) {
                return;
            }
            event.consume(true);
            this.#toggleCollapsed();
        });
        selectorContainer.appendChild(this.#collapseIcon);
        this.selectorElement = document.createElement('span');
        UI.ARIAUtils.setLabel(this.selectorElement, i18nString(UIStrings.cssSelector));
        this.selectorElement.classList.add('selector');
        if (rule instanceof SDK.CSSRule.CSSStyleRule) {
            render(html `${headerText}`, this.selectorElement);
        }
        else {
            this.selectorElement.textContent = headerText;
        }
        selectorContainer.appendChild(this.selectorElement);
        this.selectorElement.addEventListener('mouseenter', () => {
            if (this.styleInternal.parentRule instanceof SDK.CSSRule.CSSStyleRule) {
                this.onMouseEnterSelector(this.styleInternal.parentRule);
            }
        }, false);
        this.selectorElement.addEventListener('mouseleave', this.onMouseOutSelector.bind(this), false);
        this.#specificityTooltips = selectorContainer.createChild('span');
        this.#statusElement = createIcon('warning', 'styles-section-status hidden medium');
        selectorContainer.appendChild(this.#statusElement);
        // We only add braces for style rules with selectors and non-style rules, which create their own sections.
        if (headerText.length > 0 || !(rule instanceof SDK.CSSRule.CSSStyleRule)) {
            const openBrace = selectorContainer.createChild('span', 'sidebar-pane-open-brace');
            openBrace.textContent = headerText.length > 0 ? ' {' : '{'; // We don't add spacing when there is no selector.
            const closeBrace = this.#styleRuleElement.createChild('div', 'sidebar-pane-closing-brace');
            closeBrace.createChild('span', 'styles-clipboard-only').textContent = indent.repeat(this.nestingLevel);
            closeBrace.createChild('span').textContent = '}';
        }
        else {
            this.titleElement.classList.add('hidden');
            this.updateAncestorRuleList();
        }
        if (rule instanceof SDK.CSSRule.CSSStyleRule) {
            const newRuleButton = new UI.Toolbar.ToolbarButton(i18nString(UIStrings.insertStyleRuleBelow), 'plus', undefined, 'elements.new-style-rule');
            newRuleButton.addEventListener("Click" /* UI.Toolbar.ToolbarButton.Events.CLICK */, this.onNewRuleClick, this);
            newRuleButton.setSize("MICRO" /* Buttons.Button.Size.MICRO */);
            newRuleButton.element.tabIndex = -1;
            if (!this.newStyleRuleToolbar) {
                this.newStyleRuleToolbar =
                    this.element.createChild('devtools-toolbar', 'sidebar-pane-section-toolbar new-rule-toolbar');
            }
            this.newStyleRuleToolbar.appendToolbarItem(newRuleButton);
            UI.ARIAUtils.setHidden(this.newStyleRuleToolbar, true);
        }
        this.selectorElement.addEventListener('click', this.handleSelectorClick.bind(this), false);
        this.selectorElement.setAttribute('jslog', `${VisualLogging.cssRuleHeader('selector').track({ click: true, change: true })}`);
        this.element.addEventListener('contextmenu', this.handleContextMenuEvent.bind(this), false);
        this.element.addEventListener('mousedown', this.handleEmptySpaceMouseDown.bind(this), false);
        this.element.addEventListener('click', this.handleEmptySpaceClick.bind(this), false);
        this.element.addEventListener('mousemove', this.onMouseMove.bind(this), false);
        this.element.addEventListener('mouseleave', this.onMouseLeave.bind(this), false);
        this.selectedSinceMouseDown = false;
        if (rule) {
            // Prevent editing the user agent and user rules.
            if (rule.isUserAgent() || rule.isInjected()) {
                this.editable = false;
                // Check this is a real CSSRule, not a bogus object coming from BlankStylePropertiesSection.
            }
            else if (rule.header) {
                this.navigable = !rule.header.isAnonymousInlineStyleSheet();
            }
        }
        this.selectorRefElement = document.createElement('div');
        this.selectorRefElement.classList.add('styles-section-subtitle');
        this.element.prepend(this.selectorRefElement);
        this.updateRuleOrigin();
        this.titleElement.appendChild(selectorContainer);
        if (this.navigable) {
            this.element.classList.add('navigable');
        }
        if (!this.editable) {
            this.element.classList.add('read-only');
            this.propertiesTreeOutline.element.classList.add('read-only');
        }
        this.hoverableSelectorsMode = false;
        this.#isHidden = false;
        this.#isCollapsed = false;
        this.markSelectorMatches();
        this.onpopulate();
        this.updateCollapsedState();
    }
    setComputedStyles(computedStyles) {
        this.computedStyles = computedStyles;
    }
    setParentsComputedStyles(parentsComputedStyles) {
        this.parentsComputedStyles = parentsComputedStyles;
    }
    setComputedStyleExtraFields(computedStyleExtraFields) {
        this.computedStyleExtraFields = computedStyleExtraFields;
    }
    updateAuthoringHint() {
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
    setSectionIdx(sectionIdx) {
        this.sectionIdx = sectionIdx;
        this.onpopulate();
    }
    getSectionIdx() {
        return this.sectionIdx;
    }
    setInactive(inactive) {
        const wasInactive = this.#isInactive;
        this.#isInactive = inactive;
        this.element.classList.toggle('styles-section-inactive', inactive);
        this.propertiesTreeOutline.element.classList.toggle('styles-section-inactive', inactive);
        if (this.#statusElement) {
            this.#statusElement.classList.toggle('hidden', !inactive);
            this.#statusElement.title = inactive ? i18nString(UIStrings.notMatching) : '';
        }
        this.markSelectorMatches();
        if (wasInactive !== inactive) {
            this.updateCollapsedState();
        }
    }
    isInactive() {
        return this.#isInactive;
    }
    rebuildWithPayload(matchedStyles, style, computedStyles, parentsComputedStyles, computedStyleExtraFields) {
        this.matchedStyles = matchedStyles;
        this.styleInternal = style;
        this.computedStyles = computedStyles;
        this.parentsComputedStyles = parentsComputedStyles;
        this.computedStyleExtraFields = computedStyleExtraFields;
        this.#lastInheritedNode = matchedStyles.isInherited(style) ? matchedStyles.nodeForStyle(style) : null;
        this.update(true);
        this.updateCollapsedState();
    }
    inheritedNode() {
        return this.#lastInheritedNode;
    }
    treeScopeDistance() {
        const treeScope = this.styleInternal.parentRule?.treeScope;
        if (!treeScope) {
            return -1;
        }
        return SDK.CSSMatchedStyles.distanceToTreeScope(this.matchedStyles.node(), treeScope);
    }
    static createRuleOriginNode(matchedStyles, linkifier, rule) {
        if (!rule) {
            return nothing;
        }
        const ruleLocation = StylePropertiesSection.getRuleLocationFromCSSRule(rule);
        const header = rule.header;
        function linkifyRuleLocation() {
            if (!rule) {
                return null;
            }
            if (ruleLocation && header &&
                (!header.isAnonymousInlineStyleSheet() ||
                    matchedStyles.cssModel().sourceMapManager().sourceMapForClient(header))) {
                return StylePropertiesSection.linkifyRuleLocation(matchedStyles.cssModel(), linkifier, rule.header, ruleLocation);
            }
            return null;
        }
        function linkifyNode(label) {
            if (header?.ownerNode) {
                return html `<devtools-widget ${widget(e => new PanelsCommon.DOMLinkifier.DeferredDOMNodeLink(e, header.ownerNode))}>
          ${label}
        </devtools-widget>`;
            }
            if (rule && rule.style.styleSheetId && rule.treeScope) {
                // Make link for adopted stylesheet.
                const ownerNode = new SDK.DOMModel.DeferredDOMNode(rule.cssModelInternal.target(), rule.treeScope);
                // clang-format off
                return html `<devtools-widget ${widget(e => new PanelsCommon.DOMLinkifier.DeferredDOMNodeLink(e, ownerNode, undefined, rule.style.styleSheetId))}>
          ${label}
        </devtools-widget>`;
                // clang-format on
            }
            return null;
        }
        if (header?.isMutable && !header.isViaInspector()) {
            const location = header.isConstructedByNew() && !header.sourceMapURL ? null : linkifyRuleLocation();
            if (location) {
                return html `${location}`;
            }
            const label = header.isConstructedByNew() ? i18nString(UIStrings.constructedStylesheet) : STYLE_TAG;
            const node = linkifyNode(label);
            if (node) {
                return node;
            }
            return html `${label}`;
        }
        const location = linkifyRuleLocation();
        if (location) {
            return html `${location}`;
        }
        if (rule.isUserAgent()) {
            return html `${i18nString(UIStrings.userAgentStylesheet)}`;
        }
        if (rule.isInjected()) {
            return html `${i18nString(UIStrings.injectedStylesheet)}`;
        }
        if (rule.isViaInspector()) {
            return html `${i18nString(UIStrings.viaInspector)}`;
        }
        const node = linkifyNode(STYLE_TAG);
        if (node) {
            return node;
        }
        return nothing;
    }
    createRuleOriginNode(matchedStyles, linkifier, rule) {
        return StylePropertiesSection.createRuleOriginNode(matchedStyles, linkifier, rule);
    }
    static getRuleLocationFromCSSRule(rule) {
        let ruleLocation;
        if (rule instanceof SDK.CSSRule.CSSStyleRule) {
            ruleLocation = rule.style.range;
        }
        else if (rule instanceof SDK.CSSRule.CSSKeyframeRule) {
            ruleLocation = rule.key().range;
        }
        return ruleLocation;
    }
    static tryNavigateToRuleLocation(matchedStyles, rule) {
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
    static linkifyRuleLocation(cssModel, linkifier, styleSheetHeader, ruleLocation) {
        const matchingSelectorLocation = this.getCSSSelectorLocation(cssModel, styleSheetHeader, ruleLocation);
        return linkifier.linkifyCSSLocation(matchingSelectorLocation);
    }
    static getCSSSelectorLocation(cssModel, styleSheetHeader, ruleLocation) {
        const lineNumber = styleSheetHeader.lineNumberInSource(ruleLocation.startLine);
        const columnNumber = styleSheetHeader.columnNumberInSource(ruleLocation.startLine, ruleLocation.startColumn);
        return new SDK.CSSModel.CSSLocation(styleSheetHeader, lineNumber, columnNumber);
    }
    getFocused() {
        return this.propertiesTreeOutline.shadowRoot.activeElement || null;
    }
    focusNext(element) {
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
    ruleNavigation(keyboardEvent) {
        if (keyboardEvent.altKey || keyboardEvent.ctrlKey || keyboardEvent.metaKey || keyboardEvent.shiftKey) {
            return;
        }
        const focused = this.getFocused();
        let focusNext = null;
        const focusable = Array.from(this.propertiesTreeOutline.shadowRoot.querySelectorAll('[tabindex]'))
            .filter(e => e.checkVisibility());
        if (focusable.length === 0) {
            return;
        }
        const focusedIndex = focused ? focusable.indexOf(focused) : -1;
        if (keyboardEvent.key === 'ArrowLeft') {
            focusNext = focusable[focusedIndex - 1] || this.element;
        }
        else if (keyboardEvent.key === 'ArrowRight') {
            focusNext = focusable[focusedIndex + 1] || this.element;
        }
        else if (keyboardEvent.key === 'ArrowUp' || keyboardEvent.key === 'ArrowDown') {
            this.focusNext(this.element);
            return;
        }
        if (focusNext) {
            this.focusNext(focusNext);
            keyboardEvent.consume(true);
        }
    }
    onKeyDown(event) {
        const keyboardEvent = event;
        if (UI.UIUtils.isEditing() || !this.editable || keyboardEvent.altKey || keyboardEvent.ctrlKey ||
            keyboardEvent.metaKey) {
            return;
        }
        // Only handle section-level edit shortcuts when the event originated from
        // the section itself. Child editors dispatch key events that bubble up to
        // the section, and we must not treat those as section shortcuts.
        const isSectionLevelShortcut = keyboardEvent.target === this.element;
        switch (keyboardEvent.key) {
            case 'Enter':
            case ' ':
                if (!isSectionLevelShortcut) {
                    return;
                }
                this.startEditingAtFirstPosition();
                keyboardEvent.consume(true);
                break;
            case 'ArrowLeft':
            case 'ArrowRight':
            case 'ArrowUp':
            case 'ArrowDown':
                this.ruleNavigation(keyboardEvent);
                break;
            default:
                // Filter out non-printable key strokes.
                if (isSectionLevelShortcut && keyboardEvent.key.length === 1) {
                    this.addNewBlankProperty(0).startEditingName();
                }
                break;
        }
    }
    setSectionHovered(isHovered) {
        this.element.classList.toggle('styles-panel-hovered', isHovered);
        this.propertiesTreeOutline.element.classList.toggle('styles-panel-hovered', isHovered);
        if (this.hoverableSelectorsMode !== isHovered) {
            this.hoverableSelectorsMode = isHovered;
            this.markSelectorMatches();
        }
    }
    onMouseLeave(_event) {
        this.setSectionHovered(false);
        this.stylesContainer.setActiveProperty(null);
    }
    onMouseMove(event) {
        const hasCtrlOrMeta = UI.KeyboardShortcut.KeyboardShortcut.eventHasCtrlEquivalentKey(event);
        this.setSectionHovered(hasCtrlOrMeta);
        const treeElement = this.propertiesTreeOutline.treeElementFromEvent(event);
        if (treeElement instanceof StylePropertyTreeElement) {
            this.stylesContainer.setActiveProperty((treeElement));
        }
        else {
            this.stylesContainer.setActiveProperty(null);
        }
        const selection = this.element.getComponentSelection();
        if (!this.selectedSinceMouseDown && selection?.toString()) {
            this.selectedSinceMouseDown = true;
        }
    }
    style() {
        return this.styleInternal;
    }
    headerText() {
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
            return i18nString(UIStrings.sattributesStyle, { PH1: node.nodeNameInCorrectCase() });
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
    onMouseOutSelector() {
        if (this.hoverTimer) {
            clearTimeout(this.hoverTimer);
        }
        SDK.OverlayModel.OverlayModel.hideDOMNodeHighlight(SDK.TargetManager.TargetManager.instance());
    }
    onMouseEnterSelector(rule, nestingIndex) {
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
    highlight(mode = 'all', selectorList) {
        SDK.OverlayModel.OverlayModel.hideDOMNodeHighlight(SDK.TargetManager.TargetManager.instance());
        const node = this.stylesContainer.node();
        if (!node) {
            return;
        }
        node.domModel().overlayModel().highlightInOverlay({ node, selectorList }, mode);
    }
    firstSibling() {
        const parent = this.element.parentElement;
        if (!parent) {
            return null;
        }
        let childElement = parent.firstChild;
        while (childElement) {
            const childSection = this.stylesContainer.sectionByElement.get(childElement);
            if (childSection) {
                return childSection;
            }
            childElement = childElement.nextSibling;
        }
        return null;
    }
    findCurrentOrNextVisible(willIterateForward, originalSection) {
        if (!this.isHidden()) {
            return this;
        }
        if (this === originalSection) {
            return null;
        }
        if (!originalSection) {
            originalSection = this;
        }
        let visibleSibling = null;
        const nextSibling = willIterateForward ? this.nextSibling() : this.previousSibling();
        if (nextSibling) {
            visibleSibling = nextSibling.findCurrentOrNextVisible(willIterateForward, originalSection);
        }
        else {
            const loopSibling = willIterateForward ? this.firstSibling() : this.lastSibling();
            if (loopSibling) {
                visibleSibling = loopSibling.findCurrentOrNextVisible(willIterateForward, originalSection);
            }
        }
        return visibleSibling;
    }
    lastSibling() {
        const parent = this.element.parentElement;
        if (!parent) {
            return null;
        }
        let childElement = parent.lastChild;
        while (childElement) {
            const childSection = this.stylesContainer.sectionByElement.get(childElement);
            if (childSection) {
                return childSection;
            }
            childElement = childElement.previousSibling;
        }
        return null;
    }
    nextSibling() {
        let curElement = this.element;
        do {
            curElement = curElement.nextSibling;
        } while (curElement && !this.stylesContainer.sectionByElement.has(curElement));
        if (curElement) {
            return this.stylesContainer.sectionByElement.get(curElement);
        }
        return;
    }
    previousSibling() {
        let curElement = this.element;
        do {
            curElement = curElement.previousSibling;
        } while (curElement && !this.stylesContainer.sectionByElement.has(curElement));
        if (curElement) {
            return this.stylesContainer.sectionByElement.get(curElement);
        }
        return;
    }
    set activeAiSuggestion(activeAiSuggestion) {
        this.#clearActiveAiSuggestion();
        this.#activeAiSuggestion = activeAiSuggestion;
        if (this.#activeAiSuggestion) {
            this.#renderActiveAiSuggestion();
        }
    }
    get activeAiSuggestion() {
        return this.#activeAiSuggestion;
    }
    async commitActiveAiSuggestion() {
        if (!this.#activeAiSuggestion) {
            return;
        }
        const sourceTreeElement = this.#getAiSuggestionSourceTreeElement();
        // Apply everything atomically
        await sourceTreeElement?.commitAiSuggestion(this.#activeAiSuggestion.text);
    }
    #clearActiveAiSuggestion() {
        this.#getAiSuggestionSourceTreeElement()?.clearActiveAiSuggestion();
        // Clear existing ghost elements
        for (const ghost of this.ghostStyleTreeElements) {
            this.propertiesTreeOutline.removeChild(ghost);
        }
        this.ghostStyleTreeElements = [];
    }
    #renderActiveAiSuggestion() {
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
            const fakeProperty = new SDK.CSSProperty.CSSProperty(this.styleInternal, this.styleInternal.allProperties().length, property.name, property.value, false, false, true, false);
            const ghost = new GhostStylePropertyTreeElement(this.stylesContainer, this, this.matchedStyles, fakeProperty);
            this.propertiesTreeOutline.insertChild(ghost, index + i + 1);
            this.ghostStyleTreeElements.push(ghost);
        }
    }
    #getAiSuggestionSourceTreeElement() {
        if (!this.#activeAiSuggestion) {
            return;
        }
        const sourceTreeElement = this.closestPropertyForEditing(this.#activeAiSuggestion.cssProperty.index);
        if (!(sourceTreeElement instanceof StylePropertyTreeElement)) {
            return;
        }
        return sourceTreeElement;
    }
    onNewRuleClick(event) {
        event.data.consume();
        const rule = this.styleInternal.parentRule;
        if (!rule?.style.range || !rule.header) {
            return;
        }
        const range = TextUtils.TextRange.TextRange.createFromLocation(rule.style.range.endLine, rule.style.range.endColumn + 1);
        this.stylesContainer.addBlankSection(this, rule.header, range);
    }
    styleSheetEdited(edit) {
        const rule = this.styleInternal.parentRule;
        if (rule) {
            rule.rebase(edit);
        }
        else {
            this.styleInternal.rebase(edit);
        }
        this.updateAncestorRuleList();
        this.updateRuleOrigin();
    }
    createAncestorRules(rule) {
        let mediaIndex = 0;
        let containerIndex = 0;
        let scopeIndex = 0;
        let supportsIndex = 0;
        let nestingIndex = 0;
        let navigationsIndex = 0;
        this.nestingLevel = 0;
        for (const ruleType of rule.ruleTypes) {
            let ancestorRuleElement;
            switch (ruleType) {
                case "MediaRule" /* Protocol.CSS.CSSRuleType.MediaRule */:
                    ancestorRuleElement = this.createMediaElement(rule.media[mediaIndex++]);
                    break;
                case "ContainerRule" /* Protocol.CSS.CSSRuleType.ContainerRule */:
                    ancestorRuleElement = this.createContainerQueryElement(rule.containerQueries[containerIndex++], rule.style);
                    break;
                case "ScopeRule" /* Protocol.CSS.CSSRuleType.ScopeRule */:
                    ancestorRuleElement = this.createScopeElement(rule.scopes[scopeIndex++]);
                    break;
                case "SupportsRule" /* Protocol.CSS.CSSRuleType.SupportsRule */:
                    ancestorRuleElement = this.createSupportsElement(rule.supports[supportsIndex++]);
                    break;
                case "StyleRule" /* Protocol.CSS.CSSRuleType.StyleRule */:
                    ancestorRuleElement = this.createNestingElement(rule, nestingIndex++);
                    break;
                case "StartingStyleRule" /* Protocol.CSS.CSSRuleType.StartingStyleRule */:
                    ancestorRuleElement = this.createStartingStyleElement();
                    break;
                case "NavigationRule" /* Protocol.CSS.CSSRuleType.NavigationRule */:
                    ancestorRuleElement = this.createNavigationElement(rule.navigations[navigationsIndex++]);
                    break;
            }
            if (ancestorRuleElement) {
                if (ancestorRuleElement instanceof UI.Widget.Widget) {
                    ancestorRuleElement.show(this.#ancestorRuleListElement, this.#ancestorRuleListElement.firstChild, 
                    /* suppressOrphanWidgetError= */ true);
                }
                else {
                    this.#ancestorRuleListElement.prepend(ancestorRuleElement);
                }
                this.#ancestorClosingBracesElement.prepend(this.indentElement(this.createClosingBrace(), this.nestingLevel));
                this.nestingLevel++;
            }
        }
        if (this.headerText().length === 0) {
            // We reduce one level since no selector means one less pair of braces are added for declarations.
            this.nestingLevel--;
        }
    }
    createAtRuleAncestor(rule) {
        if (rule.subsection()) {
            const atRuleElement = new ElementsComponents.CSSQuery.CSSQuery();
            atRuleElement.data = {
                queryPrefix: '@' + rule.type(),
                queryText: rule.name()?.text ?? '',
                jslogContext: 'at-rule-' + rule.type(),
            };
            atRuleElement.show(this.#ancestorRuleListElement, this.#ancestorRuleListElement.firstChild, 
            /* suppressOrphanWidgetError= */ true);
            this.#ancestorClosingBracesElement.prepend(this.indentElement(this.createClosingBrace(), 0));
            this.nestingLevel = 1;
        }
    }
    maybeCreateAncestorRules(style) {
        if (style.parentRule) {
            if (style.parentRule instanceof SDK.CSSRule.CSSStyleRule) {
                this.createAncestorRules(style.parentRule);
            }
            else if (style.parentRule instanceof SDK.CSSRule.CSSAtRule) {
                this.createAtRuleAncestor(style.parentRule);
            }
            let curNestingLevel = 0;
            for (const element of this.#ancestorRuleListElement.children) {
                this.indentElement(element, curNestingLevel);
                curNestingLevel++;
            }
        }
    }
    createClosingBrace() {
        const closingBrace = document.createElement('div');
        closingBrace.append('}');
        return closingBrace;
    }
    indentElement(element, nestingLevel, clipboardOnly) {
        const indent = Common.Settings.Settings.instance().resolve(SDK.SDKSettings.textEditorIndentSettingDescriptor).get();
        const indentElement = document.createElement('span');
        indentElement.classList.add('styles-clipboard-only');
        indentElement.setAttribute('slot', 'indent');
        indentElement.textContent = indent.repeat(nestingLevel);
        element.prepend(indentElement);
        if (!clipboardOnly) {
            element.style.paddingLeft = `${nestingLevel}ch`;
        }
        return element;
    }
    createMediaQuery(media) {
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
    createContainerQuery(containerQuery) {
        let onQueryTextClick;
        if (containerQuery.styleSheetId) {
            onQueryTextClick = this.handleQueryRuleClick.bind(this, containerQuery);
        }
        return {
            type: 'query',
            data: {
                queryPrefix: '@container',
                queryName: containerQuery.textIsConditionText ? undefined : containerQuery.name,
                queryText: containerQuery.text,
                onQueryTextClick,
                onLinkActivate: async (resolvedVariable) => {
                    handleVarDefinitionActivate(resolvedVariable, this.stylesContainer);
                },
                getRegisteredPropertyDetails: (variableName) => {
                    return this.stylesContainer.getRegisteredPropertyDetails(this.matchedStyles, variableName);
                },
                jslogContext: 'container-query',
            },
        };
    }
    createSupportsQuery(supports) {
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
    createNavigationQuery(navigation) {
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
    createMediaElement(media) {
        const query = this.createMediaQuery(media);
        if (!query) {
            return;
        }
        const element = new ElementsComponents.CSSQuery.CSSQuery();
        element.data = query.data;
        return element;
    }
    createContainerQueryElement(containerQuery, style) {
        const containerQueryElement = new ElementsComponents.CSSQuery.CSSQuery();
        containerQueryElement.data = this.createContainerQuery(containerQuery).data;
        if (style) {
            const tooltipPrefix = this.sectionTooltipIdFactory.subfactory('container', this.nestingLevel);
            void containerQuery.getContainerForNode(this.matchedStyles.node().id).then(container => {
                if (container) {
                    containerQueryElement.styleQueryContext = {
                        matchedStyles: this.matchedStyles,
                        style,
                        containerNode: container.containerNode,
                        tooltipPrefix,
                    };
                }
            });
            void this.addContainerForContainerQuery(containerQuery);
        }
        return containerQueryElement;
    }
    createScopeQuery(scope) {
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
    createStartingStyleQuery() {
        return {
            type: 'query',
            data: {
                queryPrefix: '@starting-style',
                queryText: '',
                jslogContext: 'starting-style',
            },
        };
    }
    createScopeElement(scope) {
        const element = new ElementsComponents.CSSQuery.CSSQuery();
        element.data = this.createScopeQuery(scope).data;
        return element;
    }
    createStartingStyleElement( /* startingStyle: SDK.CSSStartingStyle.CSSStartingStyle*/) {
        const element = new ElementsComponents.CSSQuery.CSSQuery();
        element.data = this.createStartingStyleQuery().data;
        return element;
    }
    createSupportsElement(supports) {
        const query = this.createSupportsQuery(supports);
        if (!query) {
            return;
        }
        const element = new ElementsComponents.CSSQuery.CSSQuery();
        element.data = query.data;
        return element;
    }
    createNavigationElement(navigation) {
        const query = this.createNavigationQuery(navigation);
        if (!query) {
            return;
        }
        const element = new ElementsComponents.CSSQuery.CSSQuery();
        element.data = query.data;
        return element;
    }
    createNestingRule(rule, nestingIndex) {
        const nestingSelector = rule.nestingSelectors?.[nestingIndex];
        if (!nestingSelector) {
            return;
        }
        const parentRule = this.matchedStyles.findParentRule(rule, nestingIndex);
        if (parentRule) {
            const matchingSelectorIndexes = this.matchedStyles.getMatchingSelectors(parentRule);
            const matchingSelectors = new Array(parentRule.selectors.length).fill(false);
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
    createNestingElement(rule, nestingIndex) {
        const nestingRule = this.createNestingRule(rule, nestingIndex);
        if (!nestingRule) {
            return;
        }
        const container = document.createElement('div');
        if (nestingRule.type === 'parent-rule') {
            const selectors = this.#withFilterMatches(nestingRule.selectors);
            // clang-format off
            render(html `
        <span class="selector" @mouseenter=${nestingRule.onMouseEnter} @mouseleave=${() => this.onMouseOutSelector()}>${renderSelectors(selectors)}</span>
        <span>${renderSpecificityTooltips(selectors)}</span>
        <span class="sidebar-pane-open-brace">${' {'}</span>`, container);
            // clang-format on
            return container;
        }
        container.addEventListener('mouseenter', nestingRule.onMouseEnter, false);
        container.addEventListener('mouseleave', this.onMouseOutSelector.bind(this), false);
        container.textContent = nestingRule.text;
        return container;
    }
    async addContainerForContainerQuery(containerQuery) {
        const container = await containerQuery.getContainerForNode(this.matchedStyles.node().id);
        if (!container) {
            return;
        }
        const containerElement = new ElementsComponents.QueryContainer.QueryContainer();
        containerElement.data = {
            container: container.containerNode,
            queryName: containerQuery.name,
            onContainerLinkClick: () => {
                void ElementsPanel.instance().revealAndSelectNode(container.containerNode, { showPanel: true, focusNode: true, highlightInOverlay: false });
                void container.containerNode.scrollIntoView();
            },
        };
        containerElement.element.addEventListener('queriedsizerequested', async () => {
            const details = await container.getContainerSizeDetails();
            if (details) {
                containerElement.updateContainerQueriedSizeDetails(details);
            }
        });
        containerElement.show(this.#ancestorRuleListElement, this.#ancestorRuleListElement.firstChild, 
        /* suppressOrphanWidgetError= */ true);
    }
    updateAncestorRuleList() {
        for (const child of [...this.#ancestorRuleListElement.children]) {
            UI.Widget.Widget.get(child)?.detach(true);
        }
        this.#ancestorRuleListElement.removeChildren();
        this.#ancestorClosingBracesElement.removeChildren();
        this.maybeCreateAncestorRules(this.styleInternal);
        this.#styleRuleElement.style.paddingLeft = `${this.nestingLevel}ch`;
        if (this.headerText().length === 0 && (this.styleInternal.parentRule instanceof SDK.CSSRule.CSSStyleRule)) {
            const lastAncestor = this.#ancestorRuleListElement.lastElementChild;
            if (lastAncestor && this.#collapseIcon && this.#statusElement) {
                this.#collapseIcon.slot = 'indent';
                lastAncestor.append(this.#collapseIcon, this.#statusElement);
                lastAncestor.classList.add('has-collapse-icon');
            }
            this.#ancestorClosingBracesElement.firstElementChild?.classList.add('sidebar-pane-closing-brace');
        }
    }
    isPropertyInherited(propertyName) {
        if (this.matchedStyles.isInherited(this.styleInternal)) {
            // While rendering inherited stylesheet, reverse meaning of this property.
            // Render truly inherited properties with black, i.e. return them as non-inherited.
            return !SDK.CSSMetadata.cssMetadata().isPropertyInherited(propertyName);
        }
        return false;
    }
    nextEditableSibling() {
        let curSection = this;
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
    previousEditableSibling() {
        let curSection = this;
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
    findProperty(propertyOrName) {
        return this.propertiesTreeOutline.rootElement().children().findLast((child) => child instanceof StylePropertyTreeElement &&
            (typeof propertyOrName === 'string' ? child.property.name === propertyOrName :
                child.property === propertyOrName));
    }
    refreshUpdate(editedProperty) {
        this.stylesContainer.refreshUpdate(this, editedProperty);
    }
    updateVarFunctions(editedProperty) {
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
    update(full) {
        const headerText = this.headerText();
        this.#selectors = null;
        render(nothing, this.#specificityTooltips);
        if (this.styleInternal.parentRule instanceof SDK.CSSRule.CSSStyleRule) {
            render(html `${headerText}`, this.selectorElement);
        }
        else {
            this.selectorElement.textContent = headerText;
        }
        this.titleElement.classList.toggle('hidden', headerText.length === 0);
        this.markSelectorMatches();
        if (full) {
            this.onpopulate();
        }
        else {
            let child = this.propertiesTreeOutline.firstChild();
            while (child && child instanceof StylePropertyTreeElement) {
                child.setOverloaded(this.isPropertyOverloaded(child.property));
                child =
                    child.traverseNextTreeElement(false /* skipUnrevealed */, null /* stayWithin */, true /* dontPopulate */);
            }
        }
    }
    showAllItems(event) {
        if (event) {
            event.consume();
        }
        if (this.forceShowAll) {
            return;
        }
        this.forceShowAll = true;
        this.onpopulate();
    }
    onpopulate() {
        this.stylesContainer.setActiveProperty(null);
        this.nextEditorTriggerButtonIdx = 1;
        this.#nextStyleTooltipIdIdx = 0;
        this.propertiesTreeOutline.removeChildren();
        this.customPopulateCallback();
    }
    populateStyle(style, parent) {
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
            this.showAllButton.classList.remove('hidden');
            this.showAllButton.textContent = i18nString(UIStrings.showAllPropertiesSMore, { PH1: properties.length - count });
        }
        else {
            this.showAllButton.classList.add('hidden');
        }
    }
    isPropertyOverloaded(property) {
        return this.matchedStyles.propertyState(property) === "Overloaded" /* SDK.CSSMatchedStyles.PropertyState.OVERLOADED */;
    }
    updateFilter() {
        let hasMatchingChild = false;
        this.showAllItems();
        for (const child of this.propertiesTreeOutline.rootElement().children()) {
            if (child instanceof StylePropertyTreeElement) {
                const childHasMatches = child.updateFilter();
                hasMatchingChild = hasMatchingChild || childHasMatches;
            }
        }
        const regex = this.stylesContainer.filterRegex();
        const hideRule = !hasMatchingChild && regex !== null &&
            !regex.test(Components.Linkifier.Linkifier.untruncatedTextContent(this.element));
        this.#isHidden = hideRule;
        this.element.classList.toggle('hidden', hideRule);
        if (!hideRule && this.styleInternal.parentRule) {
            this.markSelectorHighlights();
        }
        return !hideRule;
    }
    isHidden() {
        return this.#isHidden;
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
    #shouldCollapse() {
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
        const allOverloaded = properties.every(p => this.matchedStyles.propertyState(p) === "Overloaded" /* SDK.CSSMatchedStyles.PropertyState.OVERLOADED */);
        return allOverloaded;
    }
    updateCollapsedState() {
        if (this.#manuallyCollapsed) {
            // Preserve user action if they have manually toggled the collapse state.
            return;
        }
        const shouldCollapse = this.#shouldCollapse();
        // Mark as collapsible so the toggle icon is always shown for
        // sections that can be collapsed, even after manual expansion.
        // Always make it an option to collapse inactive styles.
        this.element.classList.toggle('collapsible', shouldCollapse || this.#isInactive);
        this.#setCollapsed(shouldCollapse);
    }
    #setCollapsed(collapsed) {
        this.#isCollapsed = collapsed;
        this.element.classList.toggle('collapsed', collapsed);
        this.propertiesTreeOutline.element.classList.toggle('hidden', collapsed);
        if (this.#collapseIcon) {
            this.#collapseIcon.name = collapsed ? 'triangle-right' : 'triangle-down';
            UI.ARIAUtils.setExpanded(this.#collapseIcon, !collapsed);
            UI.ARIAUtils.setLabel(this.#collapseIcon, collapsed ? i18nString(UIStrings.expandCollapsedRule) : i18nString(UIStrings.collapseExpandedRule));
        }
    }
    #toggleCollapsed() {
        this.#manuallyCollapsed = true;
        this.#setCollapsed(!this.#isCollapsed);
    }
    /**
     * Expand a collapsed section, e.g. when navigating to a property
     * via a var() link.
     */
    expand() {
        if (!this.#isCollapsed) {
            return;
        }
        this.#setCollapsed(false);
    }
    isCollapsed() {
        return this.#isCollapsed;
    }
    markSelectorMatches() {
        const rule = this.styleInternal.parentRule;
        if (!rule || !(rule instanceof SDK.CSSRule.CSSStyleRule)) {
            return;
        }
        const matchingSelectorIndexes = this.matchedStyles.getMatchingSelectors(rule);
        const matchingSelectors = new Array(rule.selectors.length).fill(false);
        for (const matchingIndex of matchingSelectorIndexes) {
            matchingSelectors[matchingIndex] = true;
        }
        if (this.stylesContainer.isEditingStyle) {
            return;
        }
        this.renderSelectors(rule.selectors, matchingSelectors);
    }
    renderSelectors(selectors, matchingSelectors) {
        this.#selectors = this.#createSelectorData(selectors, matchingSelectors);
        this.#renderSelectorElements();
    }
    #createSelectorData(selectors, matchingSelectors) {
        return selectors.map((selector, index) => ({
            text: selector.text,
            matches: Boolean(matchingSelectors[index]),
            filterMatch: false,
            specificity: selector.specificity,
            tooltipId: selector.specificity ? this.sectionTooltipIdFactory.keyed('specificity-tooltip') : undefined,
        }));
    }
    #withFilterMatches(selectors) {
        const filterRegex = this.stylesContainer.filterRegex();
        return selectors.map(selector => ({ ...selector, filterMatch: Boolean(filterRegex?.test(selector.text)) }));
    }
    #renderSelectorElements() {
        if (!this.#selectors) {
            render(nothing, this.#specificityTooltips);
            return;
        }
        const selectors = this.#withFilterMatches(this.#selectors);
        render(renderSelectors(selectors), this.selectorElement);
        render(renderSpecificityTooltips(selectors), this.#specificityTooltips);
    }
    markSelectorHighlights() {
        this.#renderSelectorElements();
        const regex = this.stylesContainer.filterRegex();
        for (const selector of this.#ancestorRuleListElement.getElementsByClassName('simple-selector')) {
            selector.classList.toggle('filter-match', Boolean(regex?.test(selector.textContent || '')));
        }
    }
    addNewBlankProperty(index = this.propertiesTreeOutline.rootElement().childCount()) {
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
    handleEmptySpaceMouseDown() {
        this.willCauseCancelEditing = this.stylesContainer.isEditingStyle;
        this.selectedSinceMouseDown = false;
    }
    handleEmptySpaceClick(event) {
        // If collapsed, clicking anywhere on the section should expand it.
        if (this.#isCollapsed) {
            this.#toggleCollapsed();
            event.consume(true);
            return;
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
            return;
        }
        const target = event.target;
        if (target.classList.contains('header') || this.element.classList.contains('read-only') ||
            target.enclosingNodeOrSelfWithClass('ancestor-rule-list')) {
            event.consume();
            return;
        }
        const deepTarget = UI.UIUtils.deepElementFromEvent(event);
        const treeElement = deepTarget && UI.TreeOutline.TreeElement.getTreeElementBylistItemNode(deepTarget);
        if (treeElement && treeElement instanceof StylePropertyTreeElement) {
            this.addNewBlankProperty(treeElement.property.index + 1).startEditingName();
        }
        else if (target.classList.contains('selector-container') || target.classList.contains('styles-section-subtitle')) {
            this.addNewBlankProperty(0).startEditingName();
        }
        else {
            this.addNewBlankProperty().startEditingName();
        }
        event.consume(true);
    }
    handleQueryRuleClick(query, event) {
        const element = event.currentTarget;
        if (UI.UIUtils.isBeingEdited(element)) {
            return;
        }
        if (UI.KeyboardShortcut.KeyboardShortcut.eventHasCtrlEquivalentKey(event) && this.navigable) {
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
        const config = new UI.InplaceEditor.Config(this.editingMediaCommitted.bind(this, query), this.editingMediaCancelled.bind(this, element), undefined, this.editingMediaBlurHandler.bind(this));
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
    editingMediaFinished(element) {
        this.stylesContainer.setEditingStyle(false);
        const parentMediaElement = element.enclosingNodeOrSelfWithClass('query');
        parentMediaElement.classList.remove('editing-query');
    }
    editingMediaCancelled(element) {
        this.editingMediaFinished(element);
        // Mark the selectors in group if necessary.
        // This is overridden by BlankStylePropertiesSection.
        this.markSelectorMatches();
        const selection = element.getComponentSelection();
        if (selection) {
            selection.collapse(element, 0);
        }
    }
    editingMediaBlurHandler() {
        return true;
    }
    async editingMediaCommitted(query, element, newContent, _oldContent, _context, _moveDirection) {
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
    async setQueryText(query, newContent) {
        const cssModel = this.stylesContainer.cssModel();
        if (!cssModel || !query.styleSheetId) {
            return false;
        }
        this.stylesContainer.setUserOperation(true);
        const oldQueryText = query.text;
        const range = query.range;
        let queryType = '@media';
        let success = false;
        if (query instanceof SDK.CSSContainerQuery.CSSContainerQuery) {
            queryType = '@container';
            if (query.textIsConditionText) {
                success = await cssModel.setContainerQueryConditionText(query.styleSheetId, range, newContent);
            }
            else {
                success = await cssModel.setContainerQueryText(query.styleSheetId, range, newContent);
            }
        }
        else if (query instanceof SDK.CSSSupports.CSSSupports) {
            queryType = '@supports';
            success = await cssModel.setSupportsText(query.styleSheetId, range, newContent);
        }
        else if (query instanceof SDK.CSSScope.CSSScope) {
            queryType = '@scope';
            success = await cssModel.setScopeText(query.styleSheetId, range, newContent);
        }
        else if (query instanceof SDK.CSSNavigation.CSSNavigation) {
            queryType = '@navigation';
            success = await cssModel.setNavigationText(query.styleSheetId, range, newContent);
        }
        else {
            success = await cssModel.setMediaText(query.styleSheetId, range, newContent);
        }
        if (success) {
            Elements.StyleChanges.trackStyleQueryChange(this.stylesContainer.changeTracker, this.stylesContainer.node() ?? this.matchedStyles.node(), queryType, oldQueryText, newContent);
            this.matchedStyles.resetActiveProperties();
            this.stylesContainer.refreshUpdate(this);
        }
        this.stylesContainer.setUserOperation(false);
        this.editingMediaTextCommittedForTest();
        return success;
    }
    editingMediaTextCommittedForTest() {
    }
    handleSelectorClick(event) {
        const target = event.target;
        if (!target) {
            return;
        }
        if (UI.KeyboardShortcut.KeyboardShortcut.eventHasCtrlEquivalentKey(event) && this.navigable &&
            target.classList.contains('simple-selector')) {
            const selectorIndex = [...this.selectorElement.querySelectorAll('.simple-selector')].indexOf(target);
            if (selectorIndex >= 0) {
                this.navigateToSelectorSource(selectorIndex, true);
            }
            event.consume(true);
            return;
        }
        if (this.element.hasSelection()) {
            return;
        }
        if (this.styleInternal.parentRule && !this.isHeaderEditable()) {
            event.consume(true);
            return;
        }
        this.startEditingAtFirstPosition();
        event.consume(true);
    }
    handleContextMenuEvent(event) {
        const target = event.target;
        if (!target) {
            return;
        }
        const contextMenu = new UI.ContextMenu.ContextMenu(event);
        contextMenu.clipboardSection().appendItem(i18nString(UIStrings.copySelector), () => {
            const selectorText = this.headerText();
            Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(selectorText);
        }, { jslogContext: 'copy-selector' });
        contextMenu.clipboardSection().appendItem(i18nString(UIStrings.copyRule), () => {
            const ruleText = this.formatLeadingProperties().ruleText;
            Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(ruleText);
        }, { jslogContext: 'copy-rule' });
        contextMenu.clipboardSection().appendItem(i18nString(UIStrings.copyAllDeclarations), () => {
            const allDeclarationText = this.formatLeadingProperties().allDeclarationText;
            Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(allDeclarationText);
        }, { jslogContext: 'copy-all-declarations' });
        void contextMenu.show();
    }
    formatLeadingProperties() {
        const selectorText = this.headerText();
        const indent = Common.Settings.Settings.instance().resolve(SDK.SDKSettings.textEditorIndentSettingDescriptor).get();
        const style = this.style();
        const lines = [];
        // Invalid property should also be copied.
        // For example: *display: inline.
        for (const property of style.leadingProperties()) {
            if (property.disabled) {
                lines.push(`${indent}/* ${property.name}: ${property.value}; */`);
            }
            else {
                lines.push(`${indent}${property.name}: ${property.value};`);
            }
        }
        const allDeclarationText = lines.join('\n');
        const ruleText = `${selectorText} {\n${allDeclarationText}\n}`;
        return {
            allDeclarationText,
            ruleText,
        };
    }
    navigateToSelectorSource(index, focus) {
        const cssModel = this.stylesContainer.cssModel();
        if (!cssModel) {
            return;
        }
        const rule = this.styleInternal.parentRule;
        if (!rule?.header) {
            return;
        }
        const header = cssModel.styleSheetHeaderForId(rule.header.id);
        if (!header) {
            return;
        }
        const rawLocation = new SDK.CSSModel.CSSLocation(header, rule.lineNumberInSource(index), rule.columnNumberInSource(index));
        StylePropertiesSection.revealSelectorSource(rawLocation, focus);
    }
    static revealSelectorSource(rawLocation, focus) {
        const uiLocation = Bindings.CSSWorkspaceBinding.CSSWorkspaceBinding.instance().rawLocationToUILocation(rawLocation);
        if (uiLocation) {
            void Common.Revealer.reveal(uiLocation, !focus);
        }
    }
    isHeaderEditable() {
        return Boolean(this.styleInternal.parentRule);
    }
    startEditingAtFirstPosition() {
        if (!this.editable) {
            return;
        }
        if (!this.isHeaderEditable()) {
            this.moveEditorFromSelector('forward');
            return;
        }
        this.startEditingSelector();
    }
    startEditingSelector() {
        if (!this.isHeaderEditable()) {
            return;
        }
        const element = this.selectorElement;
        if (UI.UIUtils.isBeingEdited(element) || this.titleElement.classList.contains('hidden')) {
            return;
        }
        element.scrollIntoViewIfNeeded(false);
        // Reset selector marks in group, and normalize whitespace.
        const textContent = element.textContent;
        if (textContent !== null) {
            this.#specificityTooltips.querySelectorAll('devtools-tooltip')?.forEach(tooltip => tooltip.hidePopover());
            const normalizedText = textContent.replace(/\s+/g, ' ').trim();
            if (this.styleInternal.parentRule instanceof SDK.CSSRule.CSSStyleRule) {
                render(html `${normalizedText}`, element);
            }
            else {
                element.textContent = normalizedText;
            }
        }
        const config = new UI.InplaceEditor.Config(this.editingSelectorCommitted.bind(this), this.editingSelectorCancelled.bind(this), undefined);
        UI.InplaceEditor.InplaceEditor.startEditing(this.selectorElement, config);
        const selection = element.getComponentSelection();
        if (selection) {
            selection.selectAllChildren(element);
        }
        this.stylesContainer.setEditingStyle(true);
        if (element.classList.contains('simple-selector')) {
            this.navigateToSelectorSource(0, false);
        }
    }
    moveEditorFromSelector(moveDirection) {
        this.markSelectorMatches();
        if (!moveDirection) {
            return;
        }
        if (moveDirection === 'forward') {
            const firstChild = this.propertiesTreeOutline.firstChild();
            let currentChild = firstChild;
            while (currentChild?.inherited()) {
                const sibling = currentChild.nextSibling;
                currentChild = sibling instanceof StylePropertyTreeElement ? sibling : null;
            }
            if (!currentChild) {
                this.addNewBlankProperty().startEditingName();
            }
            else {
                currentChild.startEditingName();
            }
        }
        else {
            const previousSection = this.previousEditableSibling();
            if (!previousSection) {
                return;
            }
            previousSection.addNewBlankProperty().startEditingName();
        }
    }
    editingSelectorCommitted(_element, newContent, oldContent, _context, moveDirection) {
        this.editingSelectorEnded();
        if (newContent) {
            newContent = newContent.trim();
        }
        if (newContent === oldContent) {
            // Revert to a trimmed version of the selector if need be.
            if (this.styleInternal.parentRule instanceof SDK.CSSRule.CSSStyleRule) {
                render(html `${newContent}`, this.selectorElement);
            }
            else {
                this.selectorElement.textContent = newContent;
            }
            this.moveEditorFromSelector(moveDirection);
            return;
        }
        const rule = this.styleInternal.parentRule;
        if (!rule) {
            return;
        }
        function headerTextCommitted() {
            this.stylesContainer.setUserOperation(false);
            this.moveEditorFromSelector(moveDirection);
            this.editingSelectorCommittedForTest();
        }
        // This gets deleted in finishOperationAndMoveEditor(), which is called both on success and failure.
        this.stylesContainer.setUserOperation(true);
        void this.setHeaderText(rule, newContent).then(headerTextCommitted.bind(this));
    }
    setHeaderText(rule, newContent) {
        function onSelectorsUpdated(rule, oldSelector, success) {
            if (!success) {
                return Promise.resolve();
            }
            Elements.StyleChanges.trackStyleSelectorChange(this.stylesContainer.changeTracker, this.stylesContainer.node() ?? this.matchedStyles.node(), oldSelector, newContent);
            Badges.UserBadges.instance().recordAction(Badges.BadgeAction.CSS_RULE_MODIFIED);
            return this.matchedStyles.recomputeMatchingSelectors(rule).then(updateSourceRanges.bind(this, rule));
        }
        function updateSourceRanges(rule) {
            const doesAffectSelectedNode = this.matchedStyles.getMatchingSelectors(rule).length > 0;
            this.propertiesTreeOutline.element.classList.toggle('no-affect', !doesAffectSelectedNode);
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
    editingSelectorCommittedForTest() {
    }
    updateRuleOrigin() {
        const origin = this.createRuleOriginNode(this.matchedStyles, this.stylesContainer.linkifier, this.styleInternal.parentRule);
        render(origin, this.selectorRefElement, { host: this });
    }
    #createSelectorElement(className) {
        const selectorElement = document.createElement('span');
        UI.ARIAUtils.setLabel(selectorElement, i18nString(UIStrings.cssSelector));
        selectorElement.className = className;
        selectorElement.setAttribute('jslog', `${VisualLogging.cssRuleHeader('selector').track({ click: true, change: true })}`);
        selectorElement.addEventListener('mouseenter', () => {
            if (this.styleInternal.parentRule instanceof SDK.CSSRule.CSSStyleRule) {
                this.onMouseEnterSelector(this.styleInternal.parentRule);
            }
        }, false);
        selectorElement.addEventListener('mouseleave', this.onMouseOutSelector.bind(this), false);
        selectorElement.addEventListener('click', this.handleSelectorClick.bind(this), false);
        return selectorElement;
    }
    editingSelectorEnded() {
        this.stylesContainer.setEditingStyle(false);
        if (this.styleInternal.parentRule instanceof SDK.CSSRule.CSSStyleRule &&
            this.selectorElement.firstChild?.nodeType !== Node.COMMENT_NODE) {
            // InplaceEditor mutates selectorElement's DOM directly, so replace it with
            // a fresh Lit render container when editing detached Lit's marker node.
            const nextSelectorElement = this.#createSelectorElement(this.selectorElement.className);
            render(html `${this.selectorElement.textContent ?? ''}`, nextSelectorElement);
            this.selectorElement.replaceWith(nextSelectorElement);
            this.selectorElement = nextSelectorElement;
        }
    }
    editingSelectorCancelled() {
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
    closestPropertyForEditing(propertyIndex) {
        const rootElement = this.propertiesTreeOutline.rootElement();
        if (propertyIndex >= rootElement.childCount()) {
            return rootElement.lastChild();
        }
        return rootElement.childAt(propertyIndex);
    }
}
export class BlankStylePropertiesSection extends StylePropertiesSection {
    normal;
    ruleLocation;
    styleSheetHeader;
    constructor(stylesContainer, matchedStyles, defaultSelectorText, styleSheetHeader, ruleLocation, insertAfterStyle, sectionIdx) {
        const cssModel = stylesContainer.cssModel();
        const rule = SDK.CSSRule.CSSStyleRule.createDummyRule(cssModel, defaultSelectorText);
        super(stylesContainer, matchedStyles, rule.style, sectionIdx, null, null, null);
        this.normal = false;
        this.ruleLocation = ruleLocation;
        this.styleSheetHeader = styleSheetHeader;
        const locationNode = StylePropertiesSection.linkifyRuleLocation(cssModel, this.stylesContainer.linkifier, styleSheetHeader, this.actualRuleLocation());
        render(html `${locationNode}`, this.selectorRefElement, { host: this });
        this.maybeCreateAncestorRules(insertAfterStyle);
        this.element.classList.add('blank-section');
    }
    actualRuleLocation() {
        const prefix = this.rulePrefix();
        const lines = prefix.split('\n');
        const lastLine = lines[lines.length - 1];
        const editRange = new TextUtils.TextRange.TextRange(0, 0, lines.length - 1, lastLine ? lastLine.length : 0);
        return this.ruleLocation.rebaseAfterTextEdit(TextUtils.TextRange.TextRange.createFromLocation(0, 0), editRange);
    }
    rulePrefix() {
        return this.ruleLocation.startLine === 0 && this.ruleLocation.startColumn === 0 ? '' : '\n\n';
    }
    get isBlank() {
        return !this.normal;
    }
    editingSelectorCommitted(element, newContent, oldContent, context, moveDirection) {
        if (!this.isBlank) {
            super.editingSelectorCommitted(element, newContent, oldContent, context, moveDirection);
            return;
        }
        function onRuleAdded(newRule) {
            if (!newRule) {
                this.editingSelectorCancelled();
                this.editingSelectorCommittedForTest();
                return Promise.resolve();
            }
            return this.matchedStyles.addNewRule(newRule, this.matchedStyles.node())
                .then(onAddedToCascade.bind(this, newRule));
        }
        function onAddedToCascade(newRule) {
            const doesSelectorAffectSelectedNode = this.matchedStyles.getMatchingSelectors(newRule).length > 0;
            this.makeNormal(newRule);
            Elements.StyleChanges.trackStyleRuleAdded(this.stylesContainer.changeTracker, this.stylesContainer.node() ?? this.matchedStyles.node(), newRule.selectorText());
            if (!doesSelectorAffectSelectedNode) {
                this.propertiesTreeOutline.element.classList.add('no-affect');
            }
            this.updateRuleOrigin();
            this.stylesContainer.setUserOperation(false);
            this.editingSelectorEnded();
            if (this.element.parentElement) // Might have been detached already.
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
    editingSelectorCancelled() {
        this.stylesContainer.setUserOperation(false);
        if (!this.isBlank) {
            super.editingSelectorCancelled();
            return;
        }
        this.editingSelectorEnded();
        this.stylesContainer.removeSection(this);
    }
    makeNormal(newRule) {
        this.element.classList.remove('blank-section');
        this.styleInternal = newRule.style;
        // FIXME: replace this instance by a normal StylePropertiesSection.
        this.normal = true;
    }
}
export class RegisteredPropertiesSection extends StylePropertiesSection {
    constructor(stylesContainer, matchedStyles, style, sectionIdx, propertyName, expandedByDefault) {
        super(stylesContainer, matchedStyles, style, sectionIdx, null, null, null, propertyName);
        if (!expandedByDefault) {
            this.element.classList.add('hidden');
        }
        this.selectorElement.className = 'property-registration-key';
    }
    async setHeaderText(rule, newContent) {
        if (!(rule instanceof SDK.CSSRule.CSSPropertyRule)) {
            return;
        }
        const oldRange = rule.propertyName().range;
        if (!oldRange) {
            return;
        }
        const oldName = rule.propertyName().text;
        if (await rule.setPropertyName(newContent)) {
            Elements.StyleChanges.trackPropertyRuleNameChange(this.stylesContainer.changeTracker, this.stylesContainer.node() ?? this.matchedStyles.node(), oldName, newContent);
            this.stylesContainer.forceUpdate();
        }
    }
    createRuleOriginNode(matchedStyles, linkifier, rule) {
        if (rule) {
            return super.createRuleOriginNode(matchedStyles, linkifier, rule);
        }
        return html `CSS.registerProperty`;
    }
}
export class FunctionRuleSection extends StylePropertiesSection {
    #conditionView;
    constructor(stylesContainer, matchedStyles, style, children, sectionIdx, functionName, expandedByDefault, conditionView = FUNCTION_CONDITION_VIEW) {
        super(stylesContainer, matchedStyles, style, sectionIdx, null, null, null, functionName);
        this.#conditionView = conditionView;
        if (!expandedByDefault) {
            this.element.classList.add('hidden');
        }
        this.selectorElement.className = 'function-key';
        this.customPopulateCallback = () => this.addChildren(children, this.propertiesTreeOutline);
        this.onpopulate();
    }
    isHeaderEditable() {
        return false;
    }
    moveEditorFromSelector(moveDirection) {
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
    createConditionQuery(condition) {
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
    #renderCondition(condition, treeElement) {
        this.#conditionView({
            condition,
            indent: Common.Settings.Settings.instance().resolve(SDK.SDKSettings.textEditorIndentSettingDescriptor).get(),
            nestingLevel: this.nestingLevel,
        }, undefined, treeElement.listItemElement);
    }
    addChildren(children, parent) {
        for (const child of children) {
            if ('style' in child) {
                this.populateStyle(child.style, parent);
            }
            else if ('children' in child) {
                const condition = this.createConditionQuery(child);
                let newParent = parent;
                this.nestingLevel++;
                if (condition) {
                    // The condition blocks are tree elements of the imperative properties TreeOutline.
                    const treeElement = new UI.TreeOutline.TreeElement();
                    this.#renderCondition(condition, treeElement);
                    treeElement.setExpandable(true);
                    treeElement.setCollapsible(false);
                    parent.appendChild(treeElement);
                    newParent = treeElement;
                }
                this.addChildren(child.children, newParent);
                if (condition) {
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
    constructor(stylesContainer, matchedStyles, style, sectionIdx, expandedByDefault) {
        super(stylesContainer, matchedStyles, style, sectionIdx, null, null, null);
        this.selectorElement.className = 'font-palette-values-key';
        if (!expandedByDefault) {
            this.element.classList.add('hidden');
        }
    }
    isHeaderEditable() {
        return false;
    }
}
export class PositionTryRuleSection extends StylePropertiesSection {
    constructor(stylesContainer, matchedStyles, style, sectionIdx, active) {
        super(stylesContainer, matchedStyles, style, sectionIdx, null, null, null);
        this.selectorElement.className = 'position-try-values-key';
        this.propertiesTreeOutline.element.classList.toggle('no-affect', !active);
    }
    isHeaderEditable() {
        return false;
    }
}
export class KeyframePropertiesSection extends StylePropertiesSection {
    constructor(stylesContainer, matchedStyles, style, sectionIdx) {
        super(stylesContainer, matchedStyles, style, sectionIdx, null, null, null);
        this.selectorElement.className = 'keyframe-key';
    }
    headerText() {
        if (this.styleInternal.parentRule instanceof SDK.CSSRule.CSSKeyframeRule) {
            return this.styleInternal.parentRule.key().text;
        }
        return '';
    }
    setHeaderText(rule, newContent) {
        function updateSourceRanges(oldKey, success) {
            if (!success) {
                return;
            }
            Elements.StyleChanges.trackKeyframeKeyChange(this.stylesContainer.changeTracker, this.stylesContainer.node() ?? this.matchedStyles.node(), oldKey, newContent);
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
    isPropertyInherited(_propertyName) {
        return false;
    }
    isPropertyOverloaded(_property) {
        return false;
    }
    markSelectorHighlights() {
    }
    markSelectorMatches() {
        if (this.styleInternal.parentRule instanceof SDK.CSSRule.CSSKeyframeRule) {
            this.selectorElement.textContent = this.styleInternal.parentRule.key().text;
        }
    }
    highlight() {
    }
}
export class HighlightPseudoStylePropertiesSection extends StylePropertiesSection {
    isPropertyInherited(_propertyName) {
        // For highlight pseudos, all valid properties are treated as inherited.
        // Note that the meaning is reversed in this context; the result of
        // returning false here is that properties of inherited pseudos will never
        // be shown in the darker style of non-inherited properties.
        return false;
    }
}
//# sourceMappingURL=StylePropertiesSection.js.map
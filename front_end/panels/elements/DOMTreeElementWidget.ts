// Copyright 2021 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

/*
 * Copyright (C) 2007, 2008 Apple Inc.  All rights reserved.
 * Copyright (C) 2008 Matt Lilek <webkit@mattlilek.com>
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

import '../../ui/components/adorners/adorners.js';
import '../../ui/components/buttons/buttons.js';

import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as Root from '../../core/root/root.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import * as Protocol from '../../generated/protocol.js';
import * as AIAssistance from '../../models/ai-utils/ai-utils.js';
import * as Badges from '../../models/badges/badges.js';
import * as Bindings from '../../models/bindings/bindings.js';
import * as ChangeTracker from '../../models/change_tracker/change_tracker.js';
import * as Elements from '../../models/elements/elements.js';
import * as IssuesManager from '../../models/issues_manager/issues_manager.js';
import * as Workspace from '../../models/workspace/workspace.js';
import * as CodeMirror from '../../third_party/codemirror.next/codemirror.next.js';
import type * as Adorners from '../../ui/components/adorners/adorners.js';
import * as CodeHighlighter from '../../ui/components/code_highlighter/code_highlighter.js';
import * as Highlighting from '../../ui/components/highlighting/highlighting.js';
import * as TextEditor from '../../ui/components/text_editor/text_editor.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as Lit from '../../ui/lit/lit.js';
import type {DirectiveResult} from '../../ui/lit/lit.js';
import * as SettingsUI from '../../ui/settings/settings.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';
import * as PanelsCommon from '../common/common.js';

import * as ElementsComponents from './components/components.js';
import {cssPath} from './DOMPath.js';
import {getElementIssueDetails} from './ElementIssueUtils.js';
import {ElementsPanel} from './ElementsPanel.js';
import * as ElementStatePaneWidget from './ElementStatePaneWidget.js';
import {ImagePreviewPopover} from './ImagePreviewPopover.js';
import {getRegisteredDecorators, type MarkerDecorator, type MarkerDecoratorRegistration} from './MarkerDecorator.js';

/**
 * Returns the CSS selector of `node` that is used as the text signature of the anchor a change is
 * recorded on, or `undefined` if `tracker` is absent or not recording changes.
 *
 * Resolving the selector walks the ancestor chain and scans sibling lists, so it is skipped
 * entirely while change tracking is disabled.
 */
export function buildChangeSelector(tracker: ChangeTracker.ChangeTracker.ChangeTracker|undefined,
                                    node: SDK.DOMModel.DOMNode): string|undefined {
  if (!tracker?.isTracking) {
    return undefined;
  }
  if (node.nodeType() === Node.ELEMENT_NODE) {
    const selector = cssPath(node, true);
    if (selector) {
      return selector;
    }
  } else if (node.parentNode && node.parentNode.nodeType() === Node.ELEMENT_NODE) {
    const selector = cssPath(node.parentNode, true);
    if (selector) {
      return selector;
    }
  }

  return undefined;
}

const {html, nothing, render, Directives: {classMap, ifDefined, ref, repeat, styleMap, until}} = Lit;
const {animateOn} = UI.UIUtils;
const {RegisteredAdorners} = ElementsComponents.AdornerManager;

const UIStrings = {
  /**
   * @description ARIA label for a button expanding a collapsed subtree.
   */
  expand: 'Expand',
  /**
   * @description Title for Ad adorner. This element is marked as advertisement element.
   */
  thisElementWasIdentifiedAsAnAd: 'This element was identified as an ad',
  /**
   * @description Title of a section in the Ad adorner tooltip. Lists the ad script(s) responsible for generating this element.
   */
  creatorAdScriptAncestry: 'Creator ad script ancestry',
  /**
   * @description Title of a section in the Ad adorner tooltip. The filter list rule that flagged the root script in 'Creator ad script ancestry' as an ad.
   */
  rootScriptFilterListRule: 'Root script filter list rule',
  /**
   * @description Title of a section in the Ad adorner tooltip. The filter list rule that flagged the element's current resource.
   */
  filterListRule: 'Filter list rule',
  /**
   * @description Title of a section in the Ad adorner tooltip. This element was identified as an ad, but no provenance data is available.
   */
  noProvenanceAvailable: 'No provenance data is available',
  /**
   * @description A context menu item in the Elements panel. Force is used as a verb, indicating intention to make the state change.
   */
  forceState: 'Force state',
  /**
   * @description Hint element title in the DOM tree of the Elements panel.
   * @example {0} PH1
   */
  useSInTheConsoleToReferToThis: 'Use {PH1} in the console to refer to this element',
  /**
   * @description Text to cut an element, cut should be used as a verb.
   */
  cut: 'Cut',
  /**
   * @description Text for copying, copy should be used as a verb.
   */
  copy: 'Copy',
  /**
   * @description Text to paste an element, paste should be used as a verb.
   */
  paste: 'Paste',
  /**
   * @description Context menu item in the Edit as HTML editor that selects the editor's entire
   * contents. "Select all" should be used as a verb.
   */
  selectAll: 'Select all',
  /**
   * @description Text in the DOM tree of the Elements panel.
   */
  valueIsTooLargeToEdit: '<value is too large to edit>',
  /**
   * @description Element text content in the DOM tree of the Elements panel.
   */
  children: 'Children:',
  /**
   * @description ARIA label for Elements Tree adorners.
   */
  enableGridMode: 'Enable grid mode',
  /**
   * @description ARIA label for Elements Tree adorners.
   */
  disableGridMode: 'Disable grid mode',
  /**
   * @description ARIA label for Elements Tree adorners.
   */
  enableGridLanesMode: 'Enable grid-lanes mode',
  /**
   * @description ARIA label for Elements Tree adorners.
   */
  disableGridLanesMode: 'Disable grid-lanes mode',
  /**
   * @description ARIA label for an elements tree adorner.
   */
  forceOpenPopover: 'Keep this popover open',
  /**
   * @description ARIA label for an elements tree adorner.
   */
  stopForceOpenPopover: 'Stop keeping this popover open',
  /**
   * @description ARIA label for an elements tree adorner.
   */
  forceShowInterest: 'Trigger interest on this element',
  /**
   * @description ARIA label for an elements tree adorner.
   */
  stopForceShowInterest: 'Cancel interest on this element',
  /**
   * @description Label of the adorner for flex elements in the Elements panel.
   */
  enableFlexMode: 'Enable flex mode',
  /**
   * @description Label of the adorner for flex elements in the Elements panel.
   */
  disableFlexMode: 'Disable flex mode',
  /**
   * @description Label of an adorner in the Elements panel. When clicked, it enables
   * the overlay showing CSS scroll snapping for the current element.
   */
  enableScrollSnap: 'Enable scroll-snap overlay',
  /**
   * @description Label of an adorner in the Elements panel. When clicked, it disables
   * the overlay showing CSS scroll snapping for the current element.
   */
  disableScrollSnap: 'Disable scroll-snap overlay',
  /**
   * @description Label of an adorner in the Elements panel. When clicked, it enables
   * the overlay showing the container overlay for the current element.
   */
  enableContainer: 'Enable container overlay',
  /**
   * @description Label of an adorner in the Elements panel. When clicked, it disables
   * the overlay showing container for the current element.
   */
  disableContainer: 'Disable container overlay',
  /**
   * @description Label of an adorner in the Elements panel. When clicked, it forces
   * the element into applying its starting-style rules.
   */
  enableStartingStyle: 'Enable @starting-style mode',
  /**
   * @description Label of an adorner in the Elements panel. When clicked, it no longer
   * forces the element into applying its starting-style rules.
   */
  disableStartingStyle: 'Disable @starting-style mode',
  /**
   * @description Label of an adorner in the Elements panel. When clicked, it redirects
   * to the Media panel.
   */
  openMediaPanel: 'Jump to Media panel',
  /**
   * @description Text of a tooltip to redirect to another element in the Elements panel.
   */
  showPopoverTarget: 'Show element associated with the `popovertarget` attribute',
  /**
   * @description Text of a tooltip to redirect to another element in the Elements panel, associated with the `interesttarget` attribute.
   */
  showInterestTarget: 'Show element associated with the `interesttarget` attribute',
  /**
   * @description Text of a tooltip to redirect to another element in the Elements panel, associated with the `commandfor` attribute.
   */
  showCommandForTarget: 'Show element associated with the `commandfor` attribute',
  /**
   * @description Text of the tooltip for the scroll adorner.
   */
  elementHasScrollableOverflow: 'This element has a scrollable overflow',
  /**
   * @description Label of an adorner next to the html node in the Elements panel.
   */
  viewSourceCode: 'View source code',
  /**
   * @description Label of an adorner in the Elements panel. When clicked, it reveals
   * the definition of the custom element in the Sources panel.
   */
  showCustomElementDefinition: 'Show custom element definition',
  /**
   * @description ARIA label for the top-layer adorner in the DOM tree of the Elements panel. When clicked, it reveals the true location of an element.
   */
  reveal: 'Reveal',
} as const;
const str_ = i18n.i18n.registerUIStrings('panels/elements/DOMTreeElementWidget.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);

const enum TagType {
  OPENING = 'OPENING_TAG',
  CLOSING = 'CLOSING_TAG',
}

interface OpeningTagContext {
  tagType: TagType.OPENING;
  canAddAttributes: boolean;
}

interface ClosingTagContext {
  tagType: TagType.CLOSING;
}

export type TagTypeContext = OpeningTagContext|ClosingTagContext;

export function isOpeningTag(context: TagTypeContext): context is OpeningTagContext {
  return context.tagType === TagType.OPENING;
}

export interface ViewInput {
  node: SDK.DOMModel.DOMNode|null;
  isClosingTag: boolean;
  expanded: boolean;
  isExpandable: boolean;
  isXMLMimeType: boolean;
  updateRecord: Elements.ElementUpdateRecord.ElementUpdateRecord|null;
  onHighlightSearchResults: () => void;
  onExpand: () => void;
  issues?: IssuesManager.Issue.Issue[];

  containerAdornerActive: boolean;
  flexAdornerActive: boolean;
  gridAdornerActive: boolean;
  popoverAdornerActive: boolean;
  interestAdornerActive: boolean;

  adProvenance?: Protocol.Network.AdProvenance;
  target?: SDK.Target.Target;
  adTooltipId: string;

  showContainerAdorner: boolean;
  containerType?: string;
  showFlexAdorner: boolean;
  showGridAdorner: boolean;
  showGridLanesAdorner: boolean;
  showMediaAdorner: boolean;
  showPopoverAdorner: boolean;
  showInterestAdorner: boolean;
  showTopLayerAdorner: boolean;
  isSubgrid: boolean;

  showViewSourceAdorner: boolean;
  showScrollAdorner: boolean;
  showScrollSnapAdorner: boolean;
  topLayerIndex: number;
  scrollSnapAdornerActive: boolean;

  onGutterClick: (e: Event) => void;
  onContainerAdornerClick: (e: Event) => void;
  onFlexAdornerClick: (e: Event) => void;
  onGridAdornerClick: (e: Event) => void;
  onMediaAdornerClick: (e: Event) => void;
  onPopoverAdornerClick: (e: Event) => void;
  onInterestAdornerClick: (e: Event) => void;
  onScrollSnapAdornerClick: (e: Event) => void;
  onTopLayerAdornerClick: (e: Event) => void;
  onViewSourceAdornerClick: () => void;
  onSlotAdornerClick: (e: Event) => void;
  showSlotAdorner: boolean;
  showCustomElementAdorner: boolean;
  onCustomElementAdornerClick: (e: Event) => void;
  slotName?: string;
  showStartingStyleAdorner: boolean;
  startingStyleAdornerActive: boolean;
  onStartingStyleAdornerClick: (e: Event) => void;

  isHovered: boolean;
  isSelected: boolean;
  canInspect: boolean;
  showAiButton: boolean;
  aiButtonTitle?: string;
  onAiButtonClick: (e: Event) => void;
  decorations: Decoration[];
  descendantDecorations: Decoration[];
  decorationsTooltip: string;
  indent: number;
  renderSelection?: boolean;
  /**
   * When true, the view clears the previously rendered DOM before rendering
   * (e.g. to restore the attributes structure after inline editing).
   */
  clearDOM: boolean;
  onDblClick: (event: MouseEvent) => void;

  editorState: CodeMirror.EditorState|null;
  editorWidth: number|null;
}

export interface ViewOutput {
  contentElement?: HTMLElement;
  editorRef?: TextEditor.TextEditor.TextEditor;
}

/**
 * A view input that renders no node and no adorners. The widget renders it
 * when it is unbound so that its adorners get deregistered from the
 * ElementsPanel; tests use it as a baseline to override individual fields.
 */
export function emptyViewInput(): ViewInput {
  return {
    node: null,
    isClosingTag: false,
    expanded: false,
    isExpandable: false,
    isXMLMimeType: false,
    updateRecord: null,
    onHighlightSearchResults: () => {},
    onExpand: () => {},
    containerAdornerActive: false,
    flexAdornerActive: false,
    gridAdornerActive: false,
    popoverAdornerActive: false,
    interestAdornerActive: false,
    adTooltipId: '',
    showContainerAdorner: false,
    showFlexAdorner: false,
    showGridAdorner: false,
    showGridLanesAdorner: false,
    showMediaAdorner: false,
    showPopoverAdorner: false,
    showInterestAdorner: false,
    showTopLayerAdorner: false,
    isSubgrid: false,
    showViewSourceAdorner: false,
    showScrollAdorner: false,
    showScrollSnapAdorner: false,
    topLayerIndex: -1,
    scrollSnapAdornerActive: false,
    onGutterClick: () => {},
    onContainerAdornerClick: () => {},
    onFlexAdornerClick: () => {},
    onGridAdornerClick: () => {},
    onMediaAdornerClick: () => {},
    onPopoverAdornerClick: () => {},
    onInterestAdornerClick: () => {},
    onScrollSnapAdornerClick: () => {},
    onTopLayerAdornerClick: () => {},
    onViewSourceAdornerClick: () => {},
    onSlotAdornerClick: () => {},
    showSlotAdorner: false,
    showCustomElementAdorner: false,
    onCustomElementAdornerClick: () => {},
    showStartingStyleAdorner: false,
    startingStyleAdornerActive: false,
    onStartingStyleAdornerClick: () => {},
    isHovered: false,
    isSelected: false,
    canInspect: false,
    showAiButton: false,
    onAiButtonClick: () => {},
    decorations: [],
    descendantDecorations: [],
    decorationsTooltip: '',
    indent: 0,
    clearDOM: false,
    onDblClick: () => {},
    editorState: null,
    editorWidth: null,
  };
}

export function adornerRef(): DirectiveResult {
  let adorner: Adorners.Adorner.Adorner|undefined;
  return ref(el => {
    if (adorner) {
      ElementsPanel.instance().deregisterAdorner(adorner);
    }
    adorner = el as Adorners.Adorner.Adorner;
    if (adorner) {
      if (ElementsPanel.instance().isAdornerEnabled(adorner.name)) {
        adorner.show();
      } else {
        adorner.hide();
      }
      ElementsPanel.instance().registerAdorner(adorner);
    }
  });
}

export interface Decoration {
  title: string;
  color: string;
}

const DOM_UPDATE_ANIMATION_CLASS_NAME = 'dom-update-highlight';

export function handleAdornerKeydown(cb: (event: Event) => void): (event: KeyboardEvent) => void {
  return (event: KeyboardEvent) => {
    if (event.code === 'Enter' || event.code === 'Space') {
      cb(event);
      event.preventDefault();
      event.stopPropagation();
    }
  };
}

function formatCandidateLabel(node: SDK.DOMModel.DOMNode): string {
  let label = node.localName() || node.nodeName().toLowerCase();
  const id = node.getAttribute('id');
  if (id) {
    label += '#' + id;
  }
  const classes = node.getAttribute('class');
  if (classes) {
    const classList = classes.trim().split(/\s+/g).filter(Boolean);
    if (classList.length) {
      label += '.' + classList.join('.');
    }
  }
  return label;
}

function hasNodeIssues(issues?: IssuesManager.Issue.Issue[]): boolean {
  return Boolean(issues?.some(issue => {
    const details = getElementIssueDetails(issue);
    return Boolean(details && !details.attribute);
  }));
}

function renderTitle(node: SDK.DOMModel.DOMNode, input: ViewInput): Lit.LitTemplate {
  const {isClosingTag, expanded, isExpandable, isXMLMimeType, updateRecord, issues} = input;
  const {onHighlightSearchResults, onExpand} = input;
  switch (node.nodeType()) {
    case Node.ATTRIBUTE_NODE:
      return renderAttribute({name: node.name as string, value: node.value as string}, updateRecord, true, node,
                             issues);

    case Node.ELEMENT_NODE: {
      if (node.pseudoType()) {
        let pseudoElementName = node.nodeName();
        const pseudoIdentifier = node.pseudoIdentifier();
        if (pseudoIdentifier) {
          pseudoElementName += `(${pseudoIdentifier})`;
        }
        return html`<span class="webkit-html-pseudo-element">${pseudoElementName}</span>\u200B`;
      }

      const tagName = node.nodeNameInCorrectCase();
      if (isClosingTag) {
        return renderTag(node, tagName, true, expanded, true, updateRecord, issues);
      }

      const openingTag = renderTag(node, tagName, false, expanded, false, updateRecord, issues);
      // The closing tag rendered on the same line as the opening tag.
      const renderClosingTag = (): Lit.LitTemplate =>
          renderTag(node, tagName, true, expanded, false, updateRecord, issues);

      if (isExpandable) {
        if (!expanded) {
          // This button's innerText will be tested by e2e test and blink layout tests.
          // It can't have any other characters like '\n' or space, otherwise it will break tests.
          return html`${openingTag}<button
              class="elements-tree-expand-button expand-button"
              tabindex="-1"
              aria-label=${i18nString(UIStrings.expand)}
              jslog=${VisualLogging.action('expand').track({
            click: true,
          })}
              @click=${onExpand}><span class="expand-button-icon"></span></button><span style="font-size: 0;"
                  >\u2026</span>\u200B${renderClosingTag()}`;
        }
        return openingTag;
      }

      if (DOMTreeElementWidget.canShowInlineText(node)) {
        const firstChild = node.firstChild;
        if (!firstChild) {
          throw new Error('DOMTreeElementWidget._nodeTitleInfo expects node.firstChild to be defined.');
        }
        const result = convertUnicodeCharsToHTMLEntities(firstChild.nodeValue());
        const textContent = Platform.StringUtilities.collapseWhitespace(result.text);

        const renderTextNode = ref(el => {
          if (el) {
            el.textContent = textContent;
            Highlighting.highlightRangesWithStyleClass(el, result.entityRanges, 'webkit-html-entity-value');
          }
        });

        return html`${openingTag}<span class="webkit-html-text-node" jslog=${
            VisualLogging.value('text-node').track({change: true, dblclick: true})} ${
            animateOn(Boolean((updateRecord?.hasChangedChildren() || updateRecord?.isCharDataModified())),
                      DOM_UPDATE_ANIMATION_CLASS_NAME)} ${renderTextNode}></span>\u200B${renderClosingTag()}`;
      }

      if (isXMLMimeType || !ForbiddenClosingTagElements.has(tagName)) {
        return html`${openingTag}${renderClosingTag()}`;
      }
      return openingTag;
    }

    case Node.TEXT_NODE: {
      const textNodeClasses = {
        'webkit-html-text-node': true,
        'violating-element': hasNodeIssues(issues),
      };
      if (node.parentNode && node.parentNode.nodeName().toLowerCase() === 'script') {
        const text = node.nodeValue();
        const highlightNode = ref(el => {
          if (el) {
            el.textContent = text.replace(/^[\n\r]+|\s+$/g, '');
            void CodeHighlighter.CodeHighlighter.highlightNode(el, 'text/javascript').then(onHighlightSearchResults);
          }
        });
        return html`<span class=${classMap({...textNodeClasses, 'webkit-html-js-node': true})} jslog=${
            VisualLogging.value('script-text-node').track({change: true, dblclick: true})} ${highlightNode}></span>`;
      }
      if (node.parentNode && node.parentNode.nodeName().toLowerCase() === 'style') {
        const text = node.nodeValue();
        const highlightNode = ref(el => {
          if (el) {
            el.textContent = text.replace(/^[\n\r]+|\s+$/g, '');
            void CodeHighlighter.CodeHighlighter.highlightNode(el, 'text/css').then(onHighlightSearchResults);
          }
        });
        return html`<span class=${classMap({...textNodeClasses, 'webkit-html-css-node': true})} jslog=${
            VisualLogging.value('css-text-node').track({change: true, dblclick: true})} ${highlightNode}></span>`;
      }

      const result = convertUnicodeCharsToHTMLEntities(node.nodeValue());
      const textContent = Platform.StringUtilities.collapseWhitespace(result.text);
      const renderTextNode = ref(el => {
        if (el) {
          el.textContent = textContent;
          Highlighting.highlightRangesWithStyleClass(el, result.entityRanges, 'webkit-html-entity-value');
        }
      });
      return html`"<span class=${classMap(textNodeClasses)} jslog=${VisualLogging.value('text-node').track({
        change: true,
        dblclick: true,
      })} ${animateOn(Boolean(updateRecord?.isCharDataModified()), DOM_UPDATE_ANIMATION_CLASS_NAME)} ${
          renderTextNode}></span>"`;
    }

    case Node.COMMENT_NODE: {
      return html`<span class="webkit-html-comment">&lt;!--${node.nodeValue()}--&gt;</span>`;
    }

    case Node.DOCUMENT_TYPE_NODE: {
      let doctype = '<!DOCTYPE ' + node.nodeName();
      if (node.publicId) {
        doctype += ' PUBLIC "' + node.publicId + '"';
        if (node.systemId) {
          doctype += ' "' + node.systemId + '"';
        }
      } else if (node.systemId) {
        doctype += ' SYSTEM "' + node.systemId + '"';
      }
      if (node.internalSubset) {
        doctype += ' [' + node.internalSubset + ']';
      }
      doctype += '>';
      return html`<span class="webkit-html-doctype">${doctype}</span>`;
    }

    case Node.CDATA_SECTION_NODE: {
      return html`<span class="webkit-html-text-node">&lt;![CDATA[${node.nodeValue()}]]&gt;</span>`;
    }

    case Node.DOCUMENT_NODE: {
      const text = (node as SDK.DOMModel.DOMDocument).documentURL;
      return html`<span>#document (<span>${Components.Linkifier.Linkifier.renderLinkifiedUrl(text, {
        text,
        preventClick: true,
        showColumnNumber: false,
      })}</span>)</span>`;
    }

    case Node.DOCUMENT_FRAGMENT_NODE: {
      return html`<span class="webkit-html-fragment">${
          Platform.StringUtilities.collapseWhitespace(node.nodeNameInCorrectCase())}</span>`;
    }

    case Node.PROCESSING_INSTRUCTION_NODE: {
      const nodeValue = node.nodeValue();
      const maybeSpace = nodeValue ? ' ' : '';
      return html`<span class="webkit-html-processing-instruction">&lt;?<span
          class="webkit-html-tag-name" jslog=${VisualLogging.value('tag-name').track({change: true, dblclick: true})}>${
          node.nodeName()}</span>${maybeSpace}<span class="webkit-html-processing-instruction-value" jslog=${
          VisualLogging.value('processing-instruction-value').track({
            change: true,
            dblclick: true,
          })}>${nodeValue}</span>?&gt;</span>`;
    }

    default: {
      return html`${Platform.StringUtilities.collapseWhitespace(node.nodeNameInCorrectCase())}`;
    }
  }
}

function renderLinkifiedSrcset(tokens: Common.Srcset.Token[], node: SDK.DOMModel.DOMNode): Lit.TemplateResult {
  return html`${repeat(tokens, token => {
    switch (token.type) {
      case Common.Srcset.TokenType.URL:
        return renderLinkifiedValue(token.value, node);
      case Common.Srcset.TokenType.LITERAL:
        return token.value;
    }
  })}`;
}

const closingPunctuationRegex = /[\/;:\)\]\}]/g;

// FIXME: this should be made declarative next.
function setValueWithEntities(element: Element, value: string): void {
  let highlightIndex = 0;
  let highlightCount = 0;
  let additionalHighlightOffset = 0;
  const result = convertUnicodeCharsToHTMLEntities(value);
  highlightCount = result.entityRanges.length;
  const newValue = result.text.replace(closingPunctuationRegex, (match, replaceOffset) => {
    while (highlightIndex < highlightCount && result.entityRanges[highlightIndex].offset < replaceOffset) {
      result.entityRanges[highlightIndex].offset += additionalHighlightOffset;
      ++highlightIndex;
    }
    additionalHighlightOffset += 1;
    return match + '\u200B';
  });

  while (highlightIndex < highlightCount) {
    result.entityRanges[highlightIndex].offset += additionalHighlightOffset;
    ++highlightIndex;
  }
  element.setTextContentTruncatedIfNeeded(newValue);
  Highlighting.highlightRangesWithStyleClass(element, result.entityRanges, 'webkit-html-entity-value');
}

function renderLinkifiedValue(value: string, node: SDK.DOMModel.DOMNode): Lit.TemplateResult {
  const rewrittenHref = node ? node.resolveURL(value) : null;
  if (rewrittenHref === null) {
    return html`<span ${ref(el => {
      if (el) {
        setValueWithEntities(el, value);
      }
    })}></span>`;
  }
  value = value.replace(closingPunctuationRegex, '$&\u200B');
  if (value.startsWith('data:')) {
    value = Platform.StringUtilities.trimMiddle(value, 60);
  }
  // Page-authored hrefs must not open privileged URLs (e.g. `devtools://` or `chrome://`) on click. Anchors with
  // other schemes fall through to the Linkifier, which renders privileged URLs as inert text.
  const isAnchor = node && node.nodeName().toLowerCase() === 'a' && Common.ParsedURL.hasWebSafeScheme(rewrittenHref);
  if (isAnchor) {
    return html`<devtools-link class="devtools-link image-url" href=${rewrittenHref} ${ref(el => {
      if (el) {
        ImagePreviewPopover.setImageUrl(el, rewrittenHref);
      }
    })}>${Platform.StringUtilities.trimMiddle(value, 150)}</devtools-link>`;
  }
  return Components.Linkifier.Linkifier.renderLinkifiedUrl(rewrittenHref, {
    text: value,
    preventClick: true,
    showColumnNumber: false,
    bypassURLTrimming: true,
    onRef: link => {
      ImagePreviewPopover.setImageUrl(link, rewrittenHref);
    },
  });
}

const relationPromisesCache = new WeakMap<SDK.DOMModel.DOMNode, Map<string, Promise<string|Lit.LitTemplate>>>();
const relatedElementsCache = new WeakMap<SDK.DOMModel.DOMNode, Map<string, SDK.DOMModel.DOMNode|null>>();

function renderAttribute(attr: {name: string, value?: string},
                         updateRecord: Elements.ElementUpdateRecord.ElementUpdateRecord|null, isDiff: boolean,
                         node: SDK.DOMModel.DOMNode, issues?: IssuesManager.Issue.Issue[]): Lit.LitTemplate {
  const name = attr.name;
  const value = attr.value || '';
  const forceValue = isDiff;
  const isRelation = name === 'popovertarget' || name === 'interesttarget' || name === 'commandfor';
  const hasText = (forceValue || value.length > 0);
  const linkifyName = isRelation && value.length === 0;
  const linkifyValue = isRelation && value.length > 0;

  let relation: Protocol.DOM.GetElementByRelationRequestRelation|undefined = undefined;
  let tooltip = '';
  if (isRelation) {
    if (name === 'popovertarget') {
      relation = Protocol.DOM.GetElementByRelationRequestRelation.PopoverTarget;
      tooltip = i18nString(UIStrings.showPopoverTarget);
    } else if (name === 'interesttarget') {
      relation = Protocol.DOM.GetElementByRelationRequestRelation.InterestTarget;
      tooltip = i18nString(UIStrings.showInterestTarget);
    } else if (name === 'commandfor') {
      relation = Protocol.DOM.GetElementByRelationRequestRelation.CommandFor;
      tooltip = i18nString(UIStrings.showCommandForTarget);
    }
  }

  let relationPromise: Promise<string|Lit.LitTemplate>|undefined = undefined;
  if (isRelation && relation) {
    let nodeCache = relationPromisesCache.get(node);
    if (!nodeCache) {
      nodeCache = new Map();
      relationPromisesCache.set(node, nodeCache);
    }
    const cacheKey = `${relation}:${value}`;
    relationPromise = nodeCache.get(cacheKey);
    const relationType = relation;
    if (!relationPromise) {
      relationPromise = (async () => {
        try {
          const relatedElementId = await node.domModel().getElementByRelation(node.id, relationType);
          const relatedElement = node.domModel().nodeForId(relatedElementId);

          let elemCache = relatedElementsCache.get(node);
          if (!elemCache) {
            elemCache = new Map();
            relatedElementsCache.set(node, elemCache);
          }
          elemCache.set(`${name}:${value}`, relatedElement || null);

          const isNameLinking = value.length === 0;
          const fallback = isNameLinking ? name : value;

          if (!relatedElement) {
            return fallback;
          }

          const linkOptions: PanelsCommon.DOMLinkifier.Options = {
            preventKeyboardFocus: true,
            tooltip,
            isDynamicLink: true,
          };

          if (isNameLinking) {
            linkOptions.textContent = name;
          } else {
            const targetId = relatedElement.getAttribute('id');
            if (targetId) {
              linkOptions.textContent = targetId;
            }
          }

          return PanelsCommon.DOMLinkifier.Linkifier.instance().linkify(relatedElement, linkOptions);
        } catch {
          return value.length === 0 ? name : value;
        }
      })();
      nodeCache.set(cacheKey, relationPromise);
    }
  }

  const nodeName = node ? node.nodeName().toLowerCase() : '';
  const enum ValueType {
    UNKNOWN = 0,
    SRC = 1,
    SRCSET = 2,
  }
  let valueType = ValueType.UNKNOWN;
  if (nodeName && (name === 'src' || name === 'href') && value) {
    valueType = ValueType.SRC;
  } else if ((nodeName === 'img' || nodeName === 'source') && name === 'srcset') {
    valueType = ValueType.SRCSET;
  } else if (nodeName === 'image' && (name === 'xlink:href' || name === 'href')) {
    valueType = ValueType.SRCSET;
  }

  let valueContent: Lit.LitTemplate|DirectiveResult = nothing;
  if (valueType === ValueType.SRC) {
    valueContent = renderLinkifiedValue(value, node);
  } else if (valueType === ValueType.SRCSET) {
    valueContent = renderLinkifiedSrcset(Common.Srcset.parseSrcset(value), node);
  } else if (linkifyValue && relationPromise) {
    valueContent = until(relationPromise, value);
  } else if (valueType === ValueType.UNKNOWN && !isRelation) {
    valueContent = html`<span ${ref(el => {
      if (el) {
        setValueWithEntities(el, value);
      }
    })}></span>`;
  }

  const jslog = VisualLogging.value(name === 'style' ? 'style-attribute' : 'attribute').track({
    change: true,
    dblclick: true,
  });

  const hasAttributeIssues = Boolean(issues?.some(issue => getElementIssueDetails(issue)?.attribute === name));
  const attributeNameClasses = {
    'webkit-html-attribute-name': true,
    'violating-element': hasAttributeIssues,
  };

  return html`<span class="webkit-html-attribute" jslog=${jslog}><span class=${classMap(attributeNameClasses)}
      ${animateOn(Boolean(updateRecord?.isAttributeModified(name) && !hasText), DOM_UPDATE_ANIMATION_CLASS_NAME)}>${
      linkifyName && relationPromise ? until(relationPromise, name) : name}</span>${
      hasText ? html`=\u200B"<span class="webkit-html-attribute-value" ${
                    animateOn(Boolean(updateRecord?.isAttributeModified(name) && hasText),
                              DOM_UPDATE_ANIMATION_CLASS_NAME)}>${valueContent}</span>"` :
                nothing}</span>`;
}

function renderTag(node: SDK.DOMModel.DOMNode, tagName: string, isClosingTag: boolean, expanded: boolean,
                   isDistinctTreeElement: boolean, updateRecord: Elements.ElementUpdateRecord.ElementUpdateRecord|null,
                   issues?: IssuesManager.Issue.Issue[]): Lit.LitTemplate {
  const tagClasses = {
    'webkit-html-tag': true,
    close: isClosingTag && isDistinctTreeElement,
  };

  let hasUpdates = false;
  const attributes = !isClosingTag && node.hasAttributes() ? node.attributes() : [];

  if (!isClosingTag && updateRecord) {
    hasUpdates = updateRecord.hasRemovedAttributes() || updateRecord.hasRemovedChildren();
    hasUpdates = hasUpdates || (!expanded && updateRecord.hasChangedChildren());
  }

  const tagNameClass = isClosingTag ? 'webkit-html-close-tag-name' : 'webkit-html-tag-name';
  const hasTagIssues = !isClosingTag && hasNodeIssues(issues);
  const tagNameClasses = {
    [tagNameClass]: true,
    'violating-element': hasTagIssues,
  };
  const tagString = (isClosingTag ? '/' : '') + tagName;
  const jslog = !isClosingTag ? VisualLogging.value('tag-name').track({change: true, dblclick: true}) : '';

  const ariaLabel = isClosingTag ?
      `</${tagName}>` :
      `<${tagName}${
          attributes.map(attr => (attr.value ? ` ${attr.name}="${attr.value}"` : ` ${attr.name}`)).join('')}>`;

  return html`<span
      class=${classMap(tagClasses)} aria-label=${ariaLabel}
      >&lt;<span class=${classMap(tagNameClasses)} jslog=${jslog || nothing} ${
      animateOn(hasUpdates, DOM_UPDATE_ANIMATION_CLASS_NAME)}>${tagString}</span>${
      attributes.map(attr => html` ${renderAttribute(attr, updateRecord, false, node, issues)}`)}&gt;</span>\u200B`;
}

interface AdornerTemplateInput {
  name: ElementsComponents.AdornerManager.RegisteredAdorners;
  /** Body of the adorner. Defaults to the adorner name. */
  content?: Lit.LitTemplate;
  ariaLabel?: string;
  /** Additional CSS classes. `clickable` is added automatically for interactive adorners. */
  classes?: string;
  /** Makes the adorner a focusable button that reacts to click and, by default, Enter/Space. */
  onClick?: (event: Event) => void;
  /** Set to false for adorners that must only react to mouse input. */
  keyboardActivatable?: boolean;
  onMouseDown?: (event: Event) => void;
  /** When defined, the adorner is toggleable and reflects this state. */
  active?: boolean;
}

function renderAdorner(adorner: AdornerTemplateInput): Lit.LitTemplate {
  const interactive = Boolean(adorner.onClick);
  const toggleable = adorner.active !== undefined;
  const classes = [adorner.classes, interactive ? 'clickable' : undefined].filter(Boolean).join(' ');
  const onKeyDown =
      adorner.onClick && adorner.keyboardActivatable !== false ? handleAdornerKeydown(adorner.onClick) : nothing;
  // clang-format off
  return html`<devtools-adorner
      class=${classes}
      role=${ifDefined(interactive ? 'button' : undefined)}
      tabindex=${ifDefined(interactive ? 0 : undefined)}
      toggleable=${ifDefined(toggleable ? 'true' : undefined)}
      active=${ifDefined(adorner.active)}
      .name=${adorner.name}
      jslog=${VisualLogging.adorner(adorner.name).track({click: true})}
      aria-label=${ifDefined(adorner.ariaLabel)}
      @click=${adorner.onClick ?? nothing}
      @keydown=${onKeyDown}
      @mousedown=${adorner.onMouseDown ?? nothing}
      ${adornerRef()}>${adorner.content ?? html`<span>${adorner.name}</span>`}</devtools-adorner>`;
  // clang-format on
}

function maybeRenderAdAdorner(input: ViewInput): Lit.TemplateResult|typeof nothing {
  if (!input.adProvenance) {
    return nothing;
  }

  // clang-format off
  return html`
    <devtools-adorner
      aria-details=${input.adTooltipId}
      aria-label=${i18nString(UIStrings.thisElementWasIdentifiedAsAnAd)}
      .name=${RegisteredAdorners.AD}
      jslog=${VisualLogging.adorner(RegisteredAdorners.AD)}
      ${adornerRef()}>
      <span>${RegisteredAdorners.AD}</span>
    </devtools-adorner>

    <!--
      Prevent the copy event from bubbling up to the Elements tree outline. Otherwise, DevTools
      copies the underlying DOM node's HTML instead of the user's highlighted text.
    -->
    <devtools-tooltip id=${input.adTooltipId} variant=rich @copy=${(e: Event) => e.stopPropagation()}>
      <div class="ad-provenance-tooltip">
        ${input.adProvenance.filterlistRule ? html`
          <div class="ad-provenance-tooltip-title">${i18nString(UIStrings.filterListRule)}</div>
          <div class="ad-provenance-tooltip-content">${input.adProvenance.filterlistRule}</div>
        ` : nothing}

        ${input.adProvenance.adScriptAncestry && input.target ? html`
          <div class="ad-provenance-tooltip-title">${i18nString(UIStrings.creatorAdScriptAncestry)}</div>
          <div class="ad-provenance-tooltip-content">
            ${input.adProvenance.adScriptAncestry.ancestryChain.map(script => html`
              <div>
                ${UI.Widget.widget(Components.Linkifier.ScriptLocationLink, {
                  target: input.target,
                  scriptId: script.scriptId,
                  options: { jslogContext: 'ad-script' },
                })}
              </div>
            `)}
          </div>

          ${input.adProvenance.adScriptAncestry.rootScriptFilterlistRule ? html`
            <div class="ad-provenance-tooltip-title">${i18nString(UIStrings.rootScriptFilterListRule)}</div>
            <div class="ad-provenance-tooltip-content">
              ${input.adProvenance.adScriptAncestry.rootScriptFilterlistRule}
            </div>
          ` : nothing}
        ` : nothing}

        ${!input.adProvenance.adScriptAncestry && !input.adProvenance.filterlistRule ? html`
            <div class="ad-provenance-tooltip-title">${i18nString(UIStrings.noProvenanceAvailable)}</div>
          ` : nothing}
      </div>
    </devtools-tooltip>
  `;
  // clang-format on
}

export const DEFAULT_VIEW = (input: ViewInput, output: ViewOutput, target: HTMLElement): void => {
  const hasAdorners = !!input.adProvenance || input.showContainerAdorner || input.showFlexAdorner ||
      input.showGridAdorner || input.showGridLanesAdorner || input.showMediaAdorner || input.showPopoverAdorner ||
      input.showInterestAdorner || input.showTopLayerAdorner || input.showViewSourceAdorner ||
      input.showScrollAdorner || input.showScrollSnapAdorner || input.showSlotAdorner ||
      input.showStartingStyleAdorner || input.showCustomElementAdorner;
  const gutterContainerClasses = {
    'has-decorations': input.decorations.length || input.descendantDecorations.length,
    'gutter-container': true,
    hidden: Boolean(input.editorState),
  };
  if (input.clearDOM) {
    render(nothing, target);
  }
  // clang-format off
  render(html`
    <div style=${styleMap({'--indent': `${input.indent}px`})}
         @dblclick=${input.onDblClick}
         ${ref(el => { output.contentElement = el as HTMLElement; })}>
      ${input.node ? html`<span class="highlight ${input.editorState ? 'hidden' : ''}">${renderTitle(input.node, input)}</span>` : nothing}
      ${input.renderSelection !== false ? html`<div class="selection fill ${input.editorState ? 'hidden' : ''}" style=${`margin-left: ${-input.indent}px`}></div>` : nothing}
      <div class=${classMap(gutterContainerClasses)}
           style="left: ${-input.indent}px"
           @click=${input.onGutterClick}>
        <devtools-icon name="dots-horizontal"></devtools-icon>
        ${input.decorations.length || input.descendantDecorations.length ? html`
        <div class="elements-gutter-decoration-container"
             title=${input.decorationsTooltip}>
             ${input.decorations.map(d => html`<div class="elements-gutter-decoration" style="--decoration-color: ${d.color}"></div>`)}
             ${input.descendantDecorations.map(d => html`<div class="elements-gutter-decoration elements-has-decorated-children" style="--decoration-color: ${d.color}"></div>`)}
        </div>` : nothing}
      </div>
      ${hasAdorners ? html`<div class="adorner-container ${(input.editorState) ? 'hidden' : ''}">
        ${maybeRenderAdAdorner(input)}
        ${input.showViewSourceAdorner ? renderAdorner({
          name: RegisteredAdorners.VIEW_SOURCE,
          ariaLabel: i18nString(UIStrings.viewSourceCode),
          onClick: input.onViewSourceAdornerClick,
        }) : nothing}
        ${input.showCustomElementAdorner ? renderAdorner({
          name: RegisteredAdorners.CUSTOM_ELEMENT,
          classes: 'custom-element',
          ariaLabel: i18nString(UIStrings.showCustomElementDefinition),
          onClick: input.onCustomElementAdornerClick,
        }) : nothing}
        ${input.showContainerAdorner ? renderAdorner({
          name: RegisteredAdorners.CONTAINER,
          active: input.containerAdornerActive,
          ariaLabel: input.containerAdornerActive ? i18nString(UIStrings.enableContainer) : i18nString(UIStrings.disableContainer),
          onClick: input.onContainerAdornerClick,
          content: html`<span class="adorner-with-icon">
            <devtools-icon name="container"></devtools-icon>
            <span>${input.containerType}</span>
          </span>`,
        }) : nothing}
        ${input.showFlexAdorner ? renderAdorner({
          name: RegisteredAdorners.FLEX,
          active: input.flexAdornerActive,
          ariaLabel: input.flexAdornerActive ? i18nString(UIStrings.disableFlexMode) : i18nString(UIStrings.enableFlexMode),
          onClick: input.onFlexAdornerClick,
        }) : nothing}
        ${input.showGridAdorner ? renderAdorner({
          name: input.isSubgrid ? RegisteredAdorners.SUBGRID : RegisteredAdorners.GRID,
          active: input.gridAdornerActive,
          ariaLabel: input.gridAdornerActive ? i18nString(UIStrings.disableGridMode) : i18nString(UIStrings.enableGridMode),
          onClick: input.onGridAdornerClick,
        }) : nothing}
        ${input.showGridLanesAdorner ? renderAdorner({
          name: RegisteredAdorners.GRID_LANES,
          active: input.gridAdornerActive,
          ariaLabel: input.gridAdornerActive ? i18nString(UIStrings.disableGridLanesMode) : i18nString(UIStrings.enableGridLanesMode),
          onClick: input.onGridAdornerClick,
        }) : nothing}
        ${input.showMediaAdorner ? renderAdorner({
          name: RegisteredAdorners.MEDIA,
          ariaLabel: i18nString(UIStrings.openMediaPanel),
          onClick: input.onMediaAdornerClick,
          content: html`<span class="adorner-with-icon">
            <span>${RegisteredAdorners.MEDIA}</span><devtools-icon name="select-element"></devtools-icon>
          </span>`,
        }) : nothing}
        ${input.showPopoverAdorner ? renderAdorner({
          name: RegisteredAdorners.POPOVER,
          active: input.popoverAdornerActive,
          ariaLabel: input.popoverAdornerActive ? i18nString(UIStrings.stopForceOpenPopover) : i18nString(UIStrings.forceOpenPopover),
          onClick: input.onPopoverAdornerClick,
        }) : nothing}
        ${input.showInterestAdorner ? renderAdorner({
          name: RegisteredAdorners.INTEREST,
          active: input.interestAdornerActive,
          ariaLabel: input.interestAdornerActive ? i18nString(UIStrings.stopForceShowInterest) : i18nString(UIStrings.forceShowInterest),
          onClick: input.onInterestAdornerClick,
        }) : nothing}
        ${input.showTopLayerAdorner ? renderAdorner({
          name: RegisteredAdorners.TOP_LAYER,
          ariaLabel: i18nString(UIStrings.reveal),
          onClick: input.onTopLayerAdornerClick,
          content: html`<span class="adorner-with-icon">
            <span>${`top-layer (${input.topLayerIndex})`}</span><devtools-icon name="select-element"></devtools-icon>
          </span>`,
        }) : nothing}
        ${input.showStartingStyleAdorner ? renderAdorner({
          name: RegisteredAdorners.STARTING_STYLE,
          classes: 'starting-style',
          active: input.startingStyleAdornerActive,
          ariaLabel: input.startingStyleAdornerActive ? i18nString(UIStrings.disableStartingStyle) : i18nString(UIStrings.enableStartingStyle),
          onClick: input.onStartingStyleAdornerClick,
        }) : nothing}
        ${input.showScrollAdorner ? renderAdorner({
          name: RegisteredAdorners.SCROLL,
          classes: 'scroll',
          ariaLabel: i18nString(UIStrings.elementHasScrollableOverflow),
        }) : nothing}
        ${input.showSlotAdorner ? renderAdorner({
          name: RegisteredAdorners.SLOT,
          onClick: input.onSlotAdornerClick,
          keyboardActivatable: false,
          onMouseDown: (e: Event) => e.stopPropagation(),
          content: html`<span class="adorner-with-icon">
            <devtools-icon name="select-element"></devtools-icon>
            <span>${RegisteredAdorners.SLOT}</span>
          </span>`,
        }) : nothing}
        ${input.showScrollSnapAdorner ? renderAdorner({
          name: RegisteredAdorners.SCROLL_SNAP,
          classes: 'scroll-snap',
          active: input.scrollSnapAdornerActive,
          ariaLabel: input.scrollSnapAdornerActive ? i18nString(UIStrings.disableScrollSnap) : i18nString(UIStrings.enableScrollSnap),
          onClick: input.onScrollSnapAdornerClick,
        }) : nothing}
      </div>`: nothing}
      ${input.isSelected && input.canInspect ? html`
        <span class="selected-hint ${input.editorState ? 'hidden' : ''}" title=${i18nString(UIStrings.useSInTheConsoleToReferToThis, { PH1: '$0' })} aria-hidden="true"></span>
      ` : nothing}
      ${input.showAiButton ? html`
        <span class="ai-button-container ${input.editorState ? 'hidden' : ''}">
          <devtools-floating-button
            icon-name=${AIAssistance.AiUtils.getIconName()}
            title=${input.aiButtonTitle || ''}
            jslogcontext="ask-ai"
            @click=${input.onAiButtonClick}
            @mousedown=${(e: Event) => e.stopPropagation()}>
          </devtools-floating-button>
        </span>
      ` : nothing}
      ${input.editorState ? html`<div @keydown=${(event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          event.consume(true);
        }
      }}
      @mousedown=${(event: Event) => event.stopPropagation()}
      @click=${(event: Event) => event.stopPropagation()}
      class="source-code elements-tree-editor" style="width: ${input.editorWidth ?? 0}px;">
        <devtools-text-editor .state=${input.editorState} ${ref(el => {
          output.editorRef = el as TextEditor.TextEditor.TextEditor;
        })}></devtools-text-editor>
      </div>`: nothing}
    </div>
  `, target);
  // clang-format on
};

type View = typeof DEFAULT_VIEW;

export interface InitialEditState {
  attributeName?: string;
  isNewAttribute?: boolean;
  isProcessingInstruction?: boolean;
  isTextNode?: boolean;
  isEditAsHTML?: boolean;
  editAsHTMLCallback?: (success: boolean) => void;
}

interface EditAsHTMLCallbacks {
  commit: () => void;
  cancel: () => void;
  onFocusOut: (event: FocusEvent) => void;
  /** Notified when the editor's own context menu opens and closes. */
  onContextMenuToggled: (open: boolean) => void;
}

/**
 * Creates the CodeMirror state for the Edit as HTML editor: HTML language
 * support, Mod+Enter / Escape to commit / cancel, and a context menu whose
 * "Select all" spans the whole document.
 */
function createEditAsHTMLState(initialValue: string, callbacks: EditAsHTMLCallbacks): CodeMirror.EditorState {
  return CodeMirror.EditorState.create({
    doc: initialValue,
    extensions: [
      CodeMirror.keymap.of([
        {
          key: 'Mod-Enter',
          run: () => {
            callbacks.commit();
            return true;
          },
        },
        {
          key: 'Escape',
          run: () => {
            callbacks.cancel();
            return true;
          },
        },
      ]),
      TextEditor.Config.baseConfiguration(initialValue),
      TextEditor.Config.closeBrackets.instance(),
      TextEditor.Config.autocompletion.instance(),
      CodeMirror.html.html({autoCloseTags: false, selfClosingTags: true}),
      TextEditor.Config.domWordWrap.instance(),
      CodeMirror.EditorView.theme({
        '&.cm-editor': {maxHeight: '300px'},
        '.cm-scroller': {overflowY: 'auto'},
      }),
      CodeMirror.EditorView.domEventHandlers({
        focusout: callbacks.onFocusOut,
        contextmenu: (event, view) => {
          // The editor virtualizes its content, so the browser's native
          // "Select all" only reaches the rendered lines. Show a menu whose
          // "Select all" spans the whole document, like Ctrl/Cmd+A.
          event.consume(true);
          const {from, to, empty} = view.state.selection.main;
          const copy = (): void =>
              Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(view.state.sliceDoc(from, to));
          const contextMenu = new UI.ContextMenu.ContextMenu(event, {
            onSoftMenuClosed: () => callbacks.onContextMenuToggled(false),
          });
          contextMenu.clipboardSection().appendItem(i18nString(UIStrings.cut), () => {
            copy();
            view.dispatch({changes: {from, to, insert: ''}});
            view.focus();
          }, {disabled: empty, jslogContext: 'cut'});
          contextMenu.clipboardSection().appendItem(i18nString(UIStrings.copy), () => {
            copy();
            view.focus();
          }, {disabled: empty, jslogContext: 'copy'});
          contextMenu.clipboardSection().appendItem(i18nString(UIStrings.paste), () => {
            void navigator.clipboard.readText().then(text => {
              view.dispatch(view.state.replaceSelection(text));
              view.focus();
            });
          }, {jslogContext: 'paste'});
          contextMenu.editSection().appendItem(i18nString(UIStrings.selectAll), () => {
            view.dispatch({selection: {anchor: 0, head: view.state.doc.length}});
            view.focus();
          }, {jslogContext: 'select-all'});
          callbacks.onContextMenuToggled(true);
          void contextMenu.show();
          return true;
        },
      }),
    ],
  });
}

function layoutAdornersEqual(a: SDK.CSSModel.LayoutProperties|null, b: SDK.CSSModel.LayoutProperties|null): boolean {
  return Boolean(a?.isFlex) === Boolean(b?.isFlex) && Boolean(a?.isGrid) === Boolean(b?.isGrid) &&
      Boolean(a?.isSubgrid) === Boolean(b?.isSubgrid) && Boolean(a?.isGridLanes) === Boolean(b?.isGridLanes) &&
      Boolean(a?.hasScroll) === Boolean(b?.hasScroll) &&
      (a?.containerType ?? undefined) === (b?.containerType ?? undefined);
}

export class DOMTreeElementWidget extends UI.Widget.Widget {
  static override readonly INJECT: readonly[typeof IssuesManager.DOMIssuesManager.DOMIssuesManager,
                                            typeof ChangeTracker.ChangeTracker.ChangeTracker] =
      [
        IssuesManager.DOMIssuesManager.DOMIssuesManager,
        ChangeTracker.ChangeTracker.ChangeTracker,
      ] as const;
  #domIssuesManager?: IssuesManager.DOMIssuesManager.DOMIssuesManager;
  #changeTracker?: ChangeTracker.ChangeTracker.ChangeTracker;

  #node!: SDK.DOMModel.DOMNode;
  #nodeEventListeners: Common.EventTarget.EventDescriptor[] = [];
  #issueSubscriptionNodeIds = new Set<Protocol.DOM.NodeId>();
  #isClosingTag = false;
  #expanded = false;
  #isExpandable = false;
  #selected = false;
  isXMLMimeType = false;
  disableEdits = false;
  showAIButton = false;
  renderSelection = true;
  isDOMNodeSelected = false;
  initialEdit?: InitialEditState|null;
  onInitialEditCompleted?: () => void;
  attributeToHighlight?: string|null;
  onAttributeHighlighted?: () => void;
  #adornersUpdateVersion = 0;
  get adornersUpdateVersion(): number {
    return this.#adornersUpdateVersion;
  }
  set adornersUpdateVersion(version: number) {
    if (this.#adornersUpdateVersion === version) {
      return;
    }
    this.#adornersUpdateVersion = version;
    if (version > 0) {
      void this.updateAdorners();
    }
  }

  computeLeftIndent?: number|(() => number);

  /** Expands the node in the parent tree. Invoked by the `…` button of a collapsed element. */
  expandNode?: (node: SDK.DOMModel.DOMNode) => void;
  selectDOMNode?: (node: SDK.DOMModel.DOMNode, selectedByUser?: boolean) => void;
  revealInTopLayer?: (node: SDK.DOMModel.DOMNode) => void;
  showContextMenu?: (node: SDK.DOMModel.DOMNode, event: Event) => void;
  toggleHideElement?: (node: SDK.DOMModel.DOMNode) => Promise<void>;
  isToggledToHidden?: (node: SDK.DOMModel.DOMNode) => boolean;
  selectNodeAfterEdit?: (wasExpanded: boolean, error: string|null, newNode: SDK.DOMModel.DOMNode|null,
                         moveDirection?: string) => void;
  setMultilineEditing?: (multilineEditing: EditorHandles|null, node?: SDK.DOMModel.DOMNode) => void;
  visibleWidth?: () => number;

  #view: View;

  #searchQuery: string|null = null;
  #decorationsThrottler = new Common.Throttler.Throttler(100);
  #hovered: boolean;
  editing: EditorHandles|null;
  #editorRef?: TextEditor.TextEditor.TextEditor;
  // True while the Edit as HTML editor's own context menu is open, so that the
  // focusout caused by the menu taking focus does not commit the edit.
  #editAsHtmlMenuOpen = false;
  #editorState: CodeMirror.EditorState|null = null;
  #editorWidth: number|null = null;
  #highlights: Range[] = [];

  #adornersThrottler = new Common.Throttler.Throttler(100);
  // Whether the corresponding persistent overlay is currently shown for the node.
  #overlayActive: Record<OverlayKind, boolean> = {
    container: false,
    flex: false,
    grid: false,
    scrollSnap: false,
  };
  #popoverAdornerActive = false;
  get popoverAdornerActive(): boolean {
    return this.#popoverAdornerActive;
  }
  set popoverAdornerActive(active: boolean) {
    if (this.#popoverAdornerActive === active) {
      return;
    }
    this.#popoverAdornerActive = active;
    this.requestUpdate();
  }

  #activePopoverInvokerId: Protocol.DOM.BackendNodeId|null = null;
  #implicitAnchorCandidatesPromise: Promise<SDK.DOMModel.DeferredDOMNode[]>|null = null;
  #interestAdornerActive = false;
  get interestAdornerActive(): boolean {
    return this.#interestAdornerActive;
  }
  set interestAdornerActive(active: boolean) {
    if (this.#interestAdornerActive === active) {
      return;
    }
    this.#interestAdornerActive = active;
    this.requestUpdate();
  }

  onPopoverAdornerToggled?: (node: SDK.DOMModel.DOMNode, active: boolean) => void;
  onInterestAdornerToggled?: (node: SDK.DOMModel.DOMNode, active: boolean) => void;

  #startingStyleAdornerActive = false;
  #layout: SDK.CSSModel.LayoutProperties|null = null;

  #decorations: Decoration[] = [];
  #descendantDecorations: Decoration[] = [];
  #decorationsTooltip = '';

  static #adTooltipIdCounter = 0;
  #adTooltipId = `ad-tooltip-${++DOMTreeElementWidget.#adTooltipIdCounter}`;

  #updateRecord: Elements.ElementUpdateRecord.ElementUpdateRecord|null = null;

  get updateRecord(): Elements.ElementUpdateRecord.ElementUpdateRecord|null {
    return this.#updateRecord;
  }

  set updateRecord(updateRecord: Elements.ElementUpdateRecord.ElementUpdateRecord|null) {
    if (this.#updateRecord === updateRecord) {
      return;
    }
    if (!updateRecord) {
      // A pending record is consumed by the next update. Keep it if the parent
      // tree re-renders before that update has happened.
      return;
    }
    this.#updateRecord = updateRecord;
    this.requestUpdate();
  }

  get node(): SDK.DOMModel.DOMNode {
    return this.#node;
  }

  set node(node: SDK.DOMModel.DOMNode) {
    if (this.#node === node) {
      return;
    }
    this.#unbindEvents();
    if (this.#isBound && this.editing) {
      this.editing.cancel();
    }
    this.#node = node;
    this.#bindEvents();
    if (this.#isBound) {
      if (!this.#isClosingTag) {
        void this.#updateAdorners();
        this.updateDecorations();
      }
      this.requestUpdate();
    }
  }

  get isClosingTag(): boolean {
    return this.#isClosingTag;
  }

  set isClosingTag(isClosingTag: boolean) {
    if (this.#isClosingTag === isClosingTag) {
      return;
    }
    this.#unbindEvents();
    this.#isClosingTag = isClosingTag;
    this.#bindEvents();
    if (this.#isBound) {
      if (!this.#isClosingTag) {
        void this.#updateAdorners();
        this.updateDecorations();
      }
      this.requestUpdate();
    }
  }

  get expanded(): boolean {
    return this.#expanded;
  }

  set expanded(expanded: boolean) {
    this.#expanded = expanded;
    this.updateDecorations();
    this.requestUpdate();
  }

  get isExpandable(): boolean {
    return this.#isExpandable;
  }

  set isExpandable(isExpandable: boolean) {
    this.#isExpandable = isExpandable;
    this.requestUpdate();
  }

  get selected(): boolean {
    return this.#selected;
  }

  set selected(selected: boolean) {
    this.#selected = selected;
    this.requestUpdate();
  }

  get searchQuery(): string|null {
    return this.#searchQuery;
  }

  set searchQuery(query: string|null) {
    if (this.#searchQuery === query) {
      return;
    }
    this.#searchQuery = query;
    this.requestUpdate();
  }

  get tagTypeContext(): TagTypeContext {
    if (this.isClosingTag) {
      return {tagType: TagType.CLOSING};
    }
    return {
      tagType: TagType.OPENING,
      canAddAttributes: this.#node ? this.#node.nodeType() === Node.ELEMENT_NODE : false,
    };
  }

  get issues(): IssuesManager.Issue.Issue[] {
    // The widget may be created without injected dependencies so the
    // domIssuesManager can be empty, relying on the manual resolution.
    if (!this.#domIssuesManager) {
      const universe = UI.Widget.lookupUniverseForElement(this.contentElement);
      if (universe) {
        this.#domIssuesManager = universe.get(IssuesManager.DOMIssuesManager.DOMIssuesManager);
      }
    }
    this.#syncIssueSubscriptions();
    if (!this.#domIssuesManager) {
      return [];
    }
    const issues = this.#domIssuesManager.issuesForNode(this.node);
    const inlinedTextNode = this.#inlinedTextNode();
    if (inlinedTextNode) {
      // An inlined text node has no row of its own. Show its issues on the
      // row of the parent element.
      issues.push(...this.#domIssuesManager.issuesForNode(inlinedTextNode));
    }
    return issues;
  }

  /**
   * Returns the text child that this widget renders inline, between the
   * opening tag and the closing tag.
   */
  #inlinedTextNode(): SDK.DOMModel.DOMNode|null {
    if (!this.#node || this.#isClosingTag || this.#isExpandable ||
        !DOMTreeElementWidget.canShowInlineText(this.#node)) {
      return null;
    }
    return this.#node.firstChild;
  }

  #startEditingInlinedTextNode(): boolean {
    if (!this.#inlinedTextNode()) {
      return false;
    }
    const textNodeElement = this.contentElement.querySelector('.webkit-html-text-node');
    if (!textNodeElement) {
      return false;
    }
    return this.startEditingTextNode(textNodeElement);
  }

  /**
   * Subscribes to issue updates for the node and for the inlined text node.
   * Removes the subscriptions for nodes that this widget no longer renders.
   */
  #syncIssueSubscriptions(): void {
    if (!this.#domIssuesManager) {
      return;
    }
    const nodeIds = new Set<Protocol.DOM.NodeId>();
    if (this.#nodeEventListeners.length && this.#node) {
      for (const node of [this.#node, this.#inlinedTextNode()]) {
        if (node?.id) {
          nodeIds.add(node.id);
        }
      }
    }
    for (const nodeId of this.#issueSubscriptionNodeIds) {
      if (!nodeIds.has(nodeId)) {
        this.#domIssuesManager.unsubscribeByNodeId(nodeId, this.#onDOMIssueUpdated);
      }
    }
    for (const nodeId of nodeIds) {
      if (!this.#issueSubscriptionNodeIds.has(nodeId)) {
        this.#domIssuesManager.subscribeByNodeId(nodeId, this.#onDOMIssueUpdated);
      }
    }
    this.#issueSubscriptionNodeIds = nodeIds;
  }

  get changeTracker(): ChangeTracker.ChangeTracker.ChangeTracker|undefined {
    // The widget may be created without injected dependencies so the
    // changeTracker can be empty, relying on the manual resolution.
    // Note that this only works once the widget is attached to the DOM.
    this.#changeTracker ??=
        UI.Widget.lookupUniverseForElement(this.contentElement)?.get(ChangeTracker.ChangeTracker.ChangeTracker);
    return this.#changeTracker;
  }

  constructor(
      element?: HTMLElement,
      [domIssuesManager, changeTracker]:
          UI.Widget.WidgetDependencies<typeof DOMTreeElementWidget>|[IssuesManager.DOMIssuesManager.DOMIssuesManager?,
                                                                     ChangeTracker.ChangeTracker.ChangeTracker?] = [],
      view: View = DEFAULT_VIEW,
  ) {
    super(element);
    this.#domIssuesManager = domIssuesManager;
    this.#changeTracker = changeTracker;
    this.#view = view;

    this.#hovered = false;

    this.editing = null;
  }

  readonly #onExpand = (): void => {
    if (this.node) {
      this.expandNode?.(this.node);
    }
  };

  #onDblClick(event: MouseEvent): void {
    if (!this.node || this.editing || this.isClosingTag) {
      return;
    }
    if (!this.isDOMNodeSelected) {
      this.selectDOMNode?.(this.node, true);
      this.isDOMNodeSelected = true;
    }
    const target = (event.composedPath()[0] || event.target) as Element;
    if (this.startEditingTarget(target)) {
      event.preventDefault();
    }
  }

  static visibleShadowRoots(node: SDK.DOMModel.DOMNode): SDK.DOMModel.DOMNode[] {
    let roots = node.shadowRoots();
    if (roots.length &&
        !Common.Settings.Settings.instance()
             .resolve(SettingsUI.ElementsSettings.showUAShadowDOMSettingDescriptor)
             .get()) {
      roots = roots.filter(filter);
    }

    function filter(root: SDK.DOMModel.DOMNode): boolean {
      return root.shadowRootType() !== SDK.DOMModel.DOMNode.ShadowRootTypes.UserAgent;
    }
    return roots;
  }

  static canShowInlineText(node: SDK.DOMModel.DOMNode): boolean {
    if (node.contentDocument() || node.templateContent() || DOMTreeElementWidget.visibleShadowRoots(node).length ||
        node.hasPseudoElements()) {
      return false;
    }
    if (node.nodeType() !== Node.ELEMENT_NODE) {
      return false;
    }
    if (!node.firstChild || node.firstChild !== node.lastChild || node.firstChild.nodeType() !== Node.TEXT_NODE) {
      return false;
    }
    const textChild = node.firstChild;
    const maxInlineTextChildLength = 80;
    if (textChild.nodeValue().length < maxInlineTextChildLength) {
      return true;
    }
    return false;
  }

  static canEditTextNode(node: SDK.DOMModel.DOMNode): boolean {
    if (node.nodeType() === Node.ELEMENT_NODE && node.firstChild) {
      node = node.firstChild;
    }
    if (node.nodeType() !== Node.TEXT_NODE && node.nodeType() !== Node.PROCESSING_INSTRUCTION_NODE) {
      return false;
    }
    return (node.nodeValue() ?? '').length <= MaxEditableTextSize;
  }

  static populateForcedPseudoStateItems(contextMenu: UI.ContextMenu.ContextMenu, node: SDK.DOMModel.DOMNode): void {
    const pseudoClasses = ['active', 'hover', 'focus', 'visited', 'focus-within', 'focus-visible'];
    const forcedPseudoState = node.domModel().cssModel().pseudoState(node);
    const stateMenu =
        contextMenu.debugSection().appendSubMenuItem(i18nString(UIStrings.forceState), false, 'force-state');
    for (const pseudoClass of pseudoClasses) {
      const pseudoClassForced = forcedPseudoState ? forcedPseudoState.indexOf(pseudoClass) >= 0 : false;
      stateMenu.defaultSection().appendCheckboxItem(':' + pseudoClass,
                                                    setPseudoStateCallback.bind(null, pseudoClass, !pseudoClassForced),
                                                    {checked: pseudoClassForced, jslogContext: pseudoClass});
    }

    function setPseudoStateCallback(pseudoState: string, enabled: boolean): void {
      node.domModel().cssModel().forcePseudoState(node, pseudoState, enabled);
      // Show the element state pane after the user sets an element state from
      // the context menu. We assume it should help the users to discover the
      // element state pane and prevent overhead of using the context menu
      // (http://crbug.com/519254907).
      ElementStatePaneWidget.ButtonProvider.instance().showPane();
    }
  }

  #clearDOMNextUpdate = false;

  #isBound = false;

  override wasShown(): void {
    super.wasShown();
    this.onbind();
    if (!this.isClosingTag) {
      void this.#updateAdorners();
      this.updateDecorations();
    }
  }

  override willHide(): void {
    super.willHide();
    this.onunbind();
  }

  override performUpdate(): void {
    // Skip updating when in-place editing (not HTML editing indicated by the
    // editorState) is happening. Doing an update would break editing
    // (crbug.com/515639787).
    if (this.editing && !this.#editorState) {
      if (this.initialEdit) {
        const edit = this.initialEdit;
        this.initialEdit = null;
        this.onInitialEditCompleted?.();
        if (edit.isEditAsHTML) {
          edit.editAsHTMLCallback?.(false);
        }
      }
      return;
    }
    this.updateDecorations();
    const clearDOM = this.#clearDOMNextUpdate;
    this.#clearDOMNextUpdate = false;
    const isClosingTag = this.isClosingTag;
    // Handlers for interactions that are disabled in read-only trees.
    const editable = <T extends unknown[]>(handler: (...args: T) => unknown): (...args: T) => void =>
        this.disableEdits ? () => {} : (...args: T) => void handler.apply(this, args);
    const output: ViewOutput = {};
    this.#view({
      node: this.node,
      isClosingTag,
      expanded: this.#expanded,
      isExpandable: this.#isExpandable,
      isXMLMimeType: this.isXMLMimeType,
      updateRecord: this.#updateRecord,
      onHighlightSearchResults: () => this.#highlightSearchResults(),
      onExpand: this.#onExpand,

      containerAdornerActive: this.#overlayActive.container,
      adProvenance: this.node.adProvenance(),
      adTooltipId: this.#adTooltipId,
      target: this.node.domModel().target(),
      showContainerAdorner: Boolean(this.#layout?.containerType) && !isClosingTag,
      containerType: this.#layout?.containerType,
      showFlexAdorner: Boolean(this.#layout?.isFlex) && !isClosingTag,
      flexAdornerActive: this.#overlayActive.flex,
      showGridAdorner: Boolean(this.#layout?.isGrid) && !isClosingTag,
      showGridLanesAdorner: Boolean(this.#layout?.isGridLanes) && !isClosingTag,
      showMediaAdorner: this.node.isMediaNode() && !isClosingTag,
      showPopoverAdorner: Boolean(this.node.attributes().find(attr => attr.name === 'popover')) && !isClosingTag,
      showInterestAdorner: Boolean(Root.Runtime.hostConfig.devToolsAllowInterestForcing?.enabled) &&
          Boolean(this.node.attributes().find(attr => attr.name === 'interesttarget' || attr.name === 'interestfor')) &&
          !isClosingTag,
      showTopLayerAdorner: this.node.topLayerIndex() !== -1 && !isClosingTag,
      gridAdornerActive: this.#overlayActive.grid,
      popoverAdornerActive: this.#popoverAdornerActive,
      interestAdornerActive: this.#interestAdornerActive,
      isSubgrid: Boolean(this.#layout?.isSubgrid),
      showViewSourceAdorner: this.node.isRootNode() && isOpeningTag(this.tagTypeContext),
      showScrollAdorner: ((this.node.nodeName() === 'HTML' && this.node.ownerDocument?.isScrollable()) ||
                          (this.node.nodeName() !== '#document' && this.node.isScrollable())) &&
          !isClosingTag,
      decorations: this.#decorations,
      descendantDecorations: this.#expanded ? [] : this.#descendantDecorations,
      decorationsTooltip: this.#decorationsTooltip,
      indent: this.#getLeftIndent(),
      renderSelection: this.renderSelection,
      clearDOM,
      onDblClick: (event: MouseEvent) => this.#onDblClick(event),
      showScrollSnapAdorner: Boolean(this.#layout?.hasScroll) && !isClosingTag,
      scrollSnapAdornerActive: this.#overlayActive.scrollSnap,
      showSlotAdorner: Boolean(this.node.assignedSlot) && !isClosingTag,
      showCustomElementAdorner: this.node.isCustomElement() && !isClosingTag,
      onCustomElementAdornerClick: editable(this.#onCustomElementAdornerClick),
      showStartingStyleAdorner: this.node.affectedByStartingStyles() && !isClosingTag,
      startingStyleAdornerActive: this.#startingStyleAdornerActive,
      onStartingStyleAdornerClick: editable(this.#onStartingStyleAdornerClick),
      onSlotAdornerClick: () => {
        if (this.node.assignedSlot) {
          const deferredNode = this.node.assignedSlot.deferredNode;
          deferredNode.resolve(node => {
            void Common.Revealer.reveal(node);
          });
        }
      },
      topLayerIndex: this.node.topLayerIndex(),
      onViewSourceAdornerClick: editable(this.revealHTMLInSources),
      onGutterClick: this.showContextMenu ? (event: Event) => this.showContextMenu?.(this.node, event) : () => {},
      onContainerAdornerClick: editable((event: Event) => this.#togglePersistentOverlay('container', event)),
      onFlexAdornerClick: editable((event: Event) => this.#togglePersistentOverlay('flex', event)),
      onGridAdornerClick: editable((event: Event) => this.#togglePersistentOverlay('grid', event)),
      onMediaAdornerClick: editable(this.#onMediaAdornerClick),
      onPopoverAdornerClick: editable(this.#onPopoverAdornerClick),
      onInterestAdornerClick: editable(this.#onInterestAdornerClick),
      onScrollSnapAdornerClick: editable(this.#onScrollSnapAdornerClick),
      onTopLayerAdornerClick: editable(() => this.revealInTopLayer?.(this.node)),
      isHovered: this.#hovered,
      isSelected: this.#selected,
      canInspect: this.node.canInspectNode(),
      showAiButton: Boolean(this.#hovered || this.#selected) && this.node.nodeType() === Node.ELEMENT_NODE &&
          this.isAiButtonEnabled() && this.showAIButton,
      aiButtonTitle: this.isAiButtonEnabled() ?
          UI.ActionRegistry.ActionRegistry.instance().getAction('freestyler.elements-floating-button').title() :
          undefined,
      onAiButtonClick: (ev: Event) => {
        ev.stopPropagation();
        const action = UI.ActionRegistry.ActionRegistry.instance().getAction('freestyler.elements-floating-button');
        if (action) {
          void action.execute();
        }
      },
      // Pass the editor's live state when mounted so re-renders (e.g. from hover
      // or resize) do not reset CodeMirror back to the initial HTML.
      editorState: this.#editorState ? (this.#editorRef?.state ?? this.#editorState) : null,
      editorWidth: this.#editorWidth,
      issues: this.issues,
    },
               output, this.contentElement);

    this.#editorRef = output.editorRef;
    if (this.#updateRecord) {
      this.#updateRecord = null;
    }
    if (this.#searchQuery && !this.editing) {
      this.#highlightSearchResults();
    } else if (!this.#searchQuery && this.#highlights.length) {
      this.hideSearchHighlights();
    }
    if (this.initialEdit) {
      const edit = this.initialEdit;
      this.initialEdit = null;
      this.onInitialEditCompleted?.();
      if (edit.isEditAsHTML) {
        this.toggleEditAsHTML(edit.editAsHTMLCallback);
      } else if (edit.isProcessingInstruction) {
        this.startEditingProcessingInstructionValue();
      } else if (edit.isTextNode) {
        const textNode = this.contentElement.querySelector('.webkit-html-text-node');
        if (textNode) {
          this.startEditingTextNode(textNode);
        }
      } else if (edit.isNewAttribute) {
        this.addNewAttribute();
      } else if (edit.attributeName) {
        this.triggerEditAttribute(edit.attributeName);
      }
    }
    if (this.attributeToHighlight) {
      const attribute = this.attributeToHighlight;
      this.attributeToHighlight = null;
      this.onAttributeHighlighted?.();
      this.highlightAttribute(attribute);
    }
  }

  async #onCustomElementAdornerClick(event: Event): Promise<void> {
    event.stopPropagation();
    const node = this.node;
    const object = await node.resolveToObject('');
    if (!object) {
      return;
    }
    let constructorObject: SDK.RemoteObject.RemoteObject|null = null;
    try {
      const result = await object.callFunction(function(this: Element): unknown {
        const selector = this.getAttribute('is') || this.tagName.toLowerCase();
        return (typeof customElements !== 'undefined' && customElements.get(selector)) || this.constructor;
      });
      constructorObject = result.object;
    } finally {
      object.release();
    }
    if (!constructorObject) {
      return;
    }
    try {
      if (constructorObject.type === 'function') {
        const functionDetails =
            await SDK.RemoteObject.RemoteFunction.objectAsFunction(constructorObject).targetFunctionDetails();
        if (functionDetails?.location) {
          const uiLocation =
              await Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().rawLocationToUILocation(
                  functionDetails.location);
          if (uiLocation) {
            void Common.Revealer.reveal(uiLocation);
          }
        }
      }
    } finally {
      constructorObject.release();
    }
  }

  #togglePersistentOverlay(kind: PersistentOverlay, event: Event): void {
    event.stopPropagation();
    const node = this.node;
    const nodeId = node.id;
    if (!nodeId) {
      return;
    }
    const model = node.domModel().overlayModel();
    const overlay = PERSISTENT_OVERLAYS[kind];
    const enable = !overlay.isHighlighted(model, nodeId);
    if (enable) {
      overlay.highlight(model, nodeId);
    } else {
      overlay.hide(model, nodeId);
    }
    this.#overlayActive[kind] = enable;
    // Grid overlays only count towards the badge when the element is a subgrid.
    if (enable && (kind !== 'grid' || this.#layout?.isSubgrid)) {
      Badges.UserBadges.instance().recordAction(Badges.BadgeAction.MODERN_DOM_BADGE_CLICKED);
    }
    void this.updateAdorners();
  }

  #onMediaAdornerClick(event: Event): void {
    event.stopPropagation();
    void Common.Revealer.reveal(new SDK.DOMModel.RevealableMediaNode(this.node));
  }

  highlightAttribute(attributeName: string): void {
    // If the attribute is not found, we highlight the tag name instead.
    let animationElement = this.contentElement.querySelector('.webkit-html-tag-name') ?? this.element;

    if (this.node.getAttribute(attributeName) !== undefined) {
      const tag = this.contentElement.querySelector('.webkit-html-tag');
      const attributes = tag?.getElementsByClassName('webkit-html-attribute') ?? [];
      for (const attribute of attributes) {
        const attributeElement = attribute.getElementsByClassName('webkit-html-attribute-name')[0];
        if (attributeElement?.textContent === attributeName) {
          animationElement = attributeElement;
          break;
        }
      }
    }
    UI.UIUtils.runCSSAnimationOnce(animationElement, DOM_UPDATE_ANIMATION_CLASS_NAME);
  }

  get isEditing(): boolean {
    return Boolean(this.editing);
  }

  highlightSearchResults(searchQuery: string): void {
    this.searchQuery = searchQuery;
    if (!this.editing) {
      this.#highlightSearchResults();
    }
  }

  #clearHighlights(): void {
    Highlighting.HighlightManager.HighlightManager.instance().removeHighlights(this.#highlights);
    this.#highlights = [];
  }

  hideSearchHighlights(): void {
    this.#searchQuery = null;
    this.#clearHighlights();
  }

  get hovered(): boolean {
    return this.#hovered;
  }

  set hovered(isHovered: boolean) {
    if (this.#hovered === isHovered) {
      return;
    }

    this.#hovered = isHovered;
    this.requestUpdate();
  }

  onbind(): void {
    if (this.#isBound) {
      return;
    }
    this.#isBound = true;
    this.requestUpdate();
    this.#bindEvents();
  }

  #bindEvents(): void {
    if (!this.#isBound || this.#isClosingTag || !this.#node || this.#nodeEventListeners.length) {
      return;
    }
    const {DOMNodeEvents} = SDK.DOMModel;
    const node = this.#node;
    const onNodeAdornerFlagChanged = (): void => {
      this.requestUpdate();
      void this.#updateAdorners();
    };
    const setOverlayActive = (kind: OverlayKind) =>
        (event: Common.EventTarget.EventTargetEvent<{enabled: boolean}>) => {
          this.#overlayActive[kind] = event.data.enabled;
          this.requestUpdate();
        };
    this.#nodeEventListeners = [
      node.addEventListener(DOMNodeEvents.TOP_LAYER_INDEX_CHANGED, this.requestUpdate, this),
      node.addEventListener(DOMNodeEvents.SCROLLABLE_FLAG_UPDATED, onNodeAdornerFlagChanged),
      node.addEventListener(DOMNodeEvents.AD_RELATED_STATE_UPDATED, onNodeAdornerFlagChanged),
      node.addEventListener(DOMNodeEvents.CONTAINER_QUERY_OVERLAY_STATE_CHANGED, setOverlayActive('container')),
      node.addEventListener(DOMNodeEvents.FLEX_CONTAINER_OVERLAY_STATE_CHANGED, setOverlayActive('flex')),
      node.addEventListener(DOMNodeEvents.GRID_OVERLAY_STATE_CHANGED, setOverlayActive('grid')),
      node.addEventListener(DOMNodeEvents.SCROLL_SNAP_OVERLAY_STATE_CHANGED, setOverlayActive('scrollSnap')),
    ];
    this.#syncIssueSubscriptions();
  }

  clearView(): void {
    // Update the element to clean up adorner registrations with the
    // ElementsPanel.
    // We do not change the widget state in case the element is bound again.
    this.#view(emptyViewInput(), {}, this.contentElement);
  }

  onunbind(): void {
    if (!this.#isBound) {
      return;
    }
    this.#isBound = false;
    if (this.editing) {
      this.editing.cancel();
    }
    this.clearView();
    this.#unbindEvents();
  }

  #unbindEvents(): void {
    this.#implicitAnchorCandidatesPromise = null;
    this.#activePopoverInvokerId = null;
    if (!this.#nodeEventListeners.length || !this.#node) {
      return;
    }
    Common.EventTarget.removeEventListeners(this.#nodeEventListeners);
    this.#nodeEventListeners = [];
    this.#syncIssueSubscriptions();
  }

  #onDOMIssueUpdated = (): void => {
    this.performUpdate();
  };

  #onScrollSnapAdornerClick(event: Event): void {
    event.stopPropagation();
    const node = this.node;
    const nodeId = node.id;
    if (!nodeId) {
      return;
    }
    const model = node.domModel().overlayModel();
    if (this.#overlayActive.scrollSnap) {
      model.hideScrollSnapInPersistentOverlay(nodeId);
    } else {
      model.highlightScrollSnapInPersistentOverlay(nodeId);
    }
  }

  private insertInLastAttributePosition(tag: Element, node: Element): void {
    if (tag.getElementsByClassName('webkit-html-attribute').length > 0) {
      tag.insertBefore(node, tag.lastChild);
    } else if (tag.textContent !== null) {
      const matchResult = tag.textContent.match(/^<(.*?)>$/);
      if (!matchResult) {
        return;
      }
      const nodeName = matchResult[1];
      tag.textContent = '';
      UI.UIUtils.createTextChild(tag, '<' + nodeName);
      tag.appendChild(node);
      UI.UIUtils.createTextChild(tag, '>');
    }
  }

  private startEditingTarget(eventTarget: Element): boolean {
    if (!this.isDOMNodeSelected) {
      return false;
    }

    if (this.node.nodeType() !== Node.ELEMENT_NODE && this.node.nodeType() !== Node.TEXT_NODE &&
        this.node.nodeType() !== Node.PROCESSING_INSTRUCTION_NODE) {
      return false;
    }

    const textNode = eventTarget.enclosingNodeOrSelfWithClass('webkit-html-text-node') ??
        eventTarget.enclosingNodeOrSelfWithClass('webkit-html-processing-instruction-value');
    if (textNode) {
      return this.startEditingTextNode(textNode);
    }

    const attribute = eventTarget.enclosingNodeOrSelfWithClass('webkit-html-attribute');
    if (attribute) {
      return this.startEditingAttribute(attribute, eventTarget);
    }

    const tagName = eventTarget.enclosingNodeOrSelfWithClass('webkit-html-tag-name');
    if (tagName) {
      return this.startEditingTagName(tagName);
    }

    const newAttribute = eventTarget.enclosingNodeOrSelfWithClass('add-attribute');
    if (newAttribute) {
      return this.addNewAttribute();
    }

    return false;
  }

  private revealHTMLInSources(): void {
    const frameOwnerId = this.node.frameOwnerFrameId();
    if (frameOwnerId) {
      const frame = SDK.FrameManager.FrameManager.instance().getFrame(frameOwnerId);
      if (frame) {
        const sourceCode = Workspace.Workspace.WorkspaceImpl.instance().uiSourceCodeForURL(frame.url);
        void Common.Revealer.reveal(sourceCode);
      }
    }
  }

  private isAiButtonEnabled(): boolean {
    return UI.ActionRegistry.ActionRegistry.instance().hasAction('freestyler.elements-floating-button');
  }

  startEditing(): boolean|undefined {
    if (!this.isDOMNodeSelected) {
      return;
    }

    const listItem = this.element;

    if (isOpeningTag(this.tagTypeContext) && this.tagTypeContext.canAddAttributes) {
      const attribute = listItem.getElementsByClassName('webkit-html-attribute')[0];
      if (attribute) {
        const valueElement = attribute.getElementsByClassName('webkit-html-attribute-value')[0];
        return this.startEditingAttribute(attribute, valueElement ?? attribute);
      }

      return this.addNewAttribute();
    }

    if (this.node.nodeType() === Node.TEXT_NODE) {
      const textNode = listItem.getElementsByClassName('webkit-html-text-node')[0];
      if (textNode) {
        return this.startEditingTextNode(textNode);
      }
    }

    if (this.node.nodeType() === Node.PROCESSING_INSTRUCTION_NODE) {
      return this.startEditingProcessingInstructionValue();
    }

    return;
  }

  startEditingProcessingInstructionValue(): boolean|undefined {
    const processingInstructionValue =
        this.contentElement.querySelectorAll('.webkit-html-processing-instruction-value')[0];
    if (processingInstructionValue) {
      return this.startEditingTextNode(processingInstructionValue);
    }
    return;
  }

  addNewAttribute(): boolean {
    // Cannot just convert the textual html into an element without
    // a parent node. Use a temporary span container for the HTML.
    const container = document.createDocumentFragment();

    // The inline editor needs a detached element it can mutate directly, so
    // this is a one-off render outside of the view until inline editing is
    // made declarative.
    // eslint-disable-next-line @devtools/no-lit-render-outside-of-view
    render(renderAttribute({name: ' ', value: ''}, null, false, this.node), container);
    const attr = container.firstElementChild as HTMLElement;
    attr.style.marginLeft = '2px';   // overrides the .editing margin rule
    attr.style.marginRight = '2px';  // overrides the .editing margin rule
    attr.setAttribute('jslog', `${VisualLogging.value('new-attribute').track({change: true, resize: true})}`);

    const tag = this.contentElement.querySelectorAll('.webkit-html-tag')[0];
    this.insertInLastAttributePosition(tag, attr);
    attr.scrollIntoViewIfNeeded(true);
    return this.startEditingAttribute(attr, attr);
  }

  triggerEditAttribute(attributeName: string): boolean|undefined {
    const attributeElements = this.contentElement.querySelectorAll('.webkit-html-attribute-name');
    for (let i = 0, len = attributeElements.length; i < len; ++i) {
      if (attributeElements[i].textContent === attributeName) {
        for (let elem: (ChildNode|null) = attributeElements[i].nextSibling; elem; elem = elem.nextSibling) {
          if (elem.nodeType !== Node.ELEMENT_NODE) {
            continue;
          }
          if ((elem as Element).classList.contains('webkit-html-attribute-value')) {
            return this.startEditingAttribute((elem.parentElement as HTMLElement), (elem as Element));
          }
        }
        return this.startEditingAttribute((attributeElements[i].parentElement as HTMLElement), attributeElements[i]);
      }
    }

    return;
  }

  startEditingAttribute(attribute: Element, elementForSelection: Element): boolean {
    console.assert(this.element.isAncestor(attribute));

    if (UI.UIUtils.isBeingEdited(attribute)) {
      return true;
    }

    const attributeNameElement = attribute.getElementsByClassName('webkit-html-attribute-name')[0];
    if (!attributeNameElement) {
      return false;
    }

    const attributeName = attributeNameElement.textContent;
    const attributeValueElement = attribute.getElementsByClassName('webkit-html-attribute-value')[0];

    // Make sure elementForSelection is not a child of attributeValueElement.
    elementForSelection =
        (attributeValueElement && elementForSelection && attributeValueElement.isAncestor(elementForSelection)) ?
        attributeValueElement :
        (elementForSelection ?? attribute);

    function removeZeroWidthSpaceRecursive(node: Node): void {
      if (node.nodeType === Node.TEXT_NODE) {
        node.nodeValue = node.nodeValue ? node.nodeValue.replace(/\u200B/g, '') : '';
        return;
      }

      if (node.nodeType !== Node.ELEMENT_NODE) {
        return;
      }

      for (let child: (ChildNode|null) = node.firstChild; child; child = child.nextSibling) {
        removeZeroWidthSpaceRecursive(child);
      }
    }

    let attributeValue = attributeName && attributeValueElement ?
        this.node.getAttribute(attributeName)?.replaceAll('"', '&quot;') :
        undefined;

    const isRelation =
        attributeName === 'popovertarget' || attributeName === 'interesttarget' || attributeName === 'commandfor';
    if (isRelation && attributeName && attributeValueElement) {
      const rawValue = this.node.getAttribute(attributeName) || '';
      const relatedElement = relatedElementsCache.get(this.node)?.get(`${attributeName}:${rawValue}`);
      if (relatedElement) {
        attributeValue = relatedElement.getAttribute('id') || '';
      }
    }

    if (attributeValue !== undefined) {
      attributeValueElement.setTextContentTruncatedIfNeeded(attributeValue,
                                                            i18nString(UIStrings.valueIsTooLargeToEdit));
    }

    // Remove zero-width spaces that were added by nodeTitleInfo.
    removeZeroWidthSpaceRecursive(attribute);

    const config = new UI.InplaceEditor.Config(this.attributeEditingCommitted.bind(this),
                                               this.editingCancelled.bind(this), attributeName);

    function postKeyDownFinishHandler(event: Event): string {
      UI.UIUtils.handleElementValueModifications(event, attribute);
      return '';
    }

    if (!Common.ParsedURL.ParsedURL.fromString(attributeValueElement?.textContent || '')) {
      config.setPostKeydownFinishHandler(postKeyDownFinishHandler);
    }

    this.updateEditorHandles(attribute, config);

    const componentSelection = this.element.getComponentSelection();
    componentSelection?.selectAllChildren(elementForSelection);

    return true;
  }

  startEditingTextNode(textNodeElement: Element): boolean {
    if (UI.UIUtils.isBeingEdited(textNodeElement)) {
      return true;
    }

    let textNode: SDK.DOMModel.DOMNode = this.node;
    // We only show text nodes inline in elements if the element only
    // has a single child, and that child is a text node.
    if (textNode.nodeType() === Node.ELEMENT_NODE && textNode.firstChild) {
      textNode = textNode.firstChild;
    }
    if (!DOMTreeElementWidget.canEditTextNode(textNode)) {
      return false;
    }

    const container = textNodeElement.enclosingNodeOrSelfWithClass('webkit-html-text-node');
    if (container) {
      container.textContent = textNode.nodeValue();
    }  // Strip the CSS or JS highlighting if present.
    const config = new UI.InplaceEditor.Config(this.textNodeEditingCommitted.bind(this, textNode),
                                               this.editingCancelled.bind(this), null);
    this.updateEditorHandles(textNodeElement, config);
    const componentSelection = this.element.getComponentSelection();
    componentSelection?.selectAllChildren(textNodeElement);

    return true;
  }

  startEditingTagName(element?: Element): boolean {
    const tagNameElement = element ?? this.contentElement.querySelector('.webkit-html-tag-name');
    if (!tagNameElement) {
      return false;
    }

    const tagName = tagNameElement.textContent;
    if (tagName !== null && EditTagBlocklist.has(tagName.toLowerCase())) {
      return false;
    }

    if (UI.UIUtils.isBeingEdited(tagNameElement)) {
      return true;
    }

    const closingTagElement = this.distinctClosingTagElement();

    const keyupListener = (): void => {
      if (closingTagElement) {
        closingTagElement.textContent = '</' + tagNameElement.textContent + '>';
      }
    };

    const keydownListener = (event: Event): void => {
      if ((event as KeyboardEvent).key !== ' ') {
        return;
      }
      this.editing?.commit();
      event.consume(true);
    };

    const removeListeners = (): void => {
      tagNameElement.removeEventListener('keyup', keyupListener, false);
      tagNameElement.removeEventListener('keydown', keydownListener, false);
    };

    const editingCommitted = (element: Element, newTagName: string, oldText: string|null, tagName: string|null,
                              moveDirection: string): void => {
      removeListeners();
      this.tagNameEditingCommitted(element, newTagName, oldText, tagName, moveDirection);
    };

    const editingCancelled = (element: Element, tagName: string|null): void => {
      removeListeners();
      this.editingCancelled(element, tagName);
    };

    tagNameElement.addEventListener('keyup', keyupListener, false);
    tagNameElement.addEventListener('keydown', keydownListener, false);

    const config = new UI.InplaceEditor.Config<string|null>(editingCommitted, editingCancelled, tagName);
    this.updateEditorHandles(tagNameElement, config);
    const componentSelection = this.element.getComponentSelection();
    componentSelection?.selectAllChildren(tagNameElement);
    return true;
  }

  private updateEditorHandles<T>(element: Element, config: UI.InplaceEditor.Config<T>): void {
    const editorHandles = UI.InplaceEditor.InplaceEditor.startEditing(element, config);
    if (!editorHandles) {
      this.editing = null;
    } else {
      this.editing = {
        commit: editorHandles.commit,
        cancel: editorHandles.cancel,
        resize: () => {},
      };
    }
  }

  private async startEditingAsHTML(commitCallback: (arg0: string, arg1: string) => void, disposeCallback: () => void,
                                   maybeInitialValue: string|null|undefined): Promise<void> {
    if (maybeInitialValue === null || maybeInitialValue === undefined) {
      disposeCallback();
      return;
    }
    if (this.editing) {
      disposeCallback();
      return;
    }

    const initialValue = convertUnicodeCharsToHTMLEntities(maybeInitialValue).text;

    const resize = (): void => {
      if (this.visibleWidth) {
        this.#editorWidth = this.visibleWidth() - this.#getLeftIndent() - 30;
        this.requestUpdate();
      }
    };

    const dispose = (): void => {
      if (!this.editing && !this.#editorState) {
        return;
      }
      this.editing = null;
      this.#editorState = null;
      this.#editorRef = undefined;
      this.requestUpdate();

      if (this.setMultilineEditing) {
        this.setMultilineEditing(null, this.node);
      }

      disposeCallback();
    };

    const commit = (): void => {
      if (this.#editorRef) {
        commitCallback(initialValue, this.#editorRef.editor.state.doc.toString());
      }
      dispose();
    };

    // Append editor.
    this.#editorState = createEditAsHTMLState(initialValue, {
      commit: () => this.editing?.commit(),
      cancel: () => this.editing?.cancel(),
      onFocusOut: event => {
        if (!this.#editorRef || this.#editAsHtmlMenuOpen) {
          return;
        }
        // The relatedTarget is null when no element gains focus, e.g. switching windows.
        const relatedTarget = (event.relatedTarget as Node | null);
        if (relatedTarget && !relatedTarget.isSelfOrDescendant(this.#editorRef) &&
            !relatedTarget.isSelfOrDescendant(this.contentElement)) {
          this.editing?.commit();
        }
      },
      onContextMenuToggled: open => {
        this.#editAsHtmlMenuOpen = open;
      },
    });
    this.requestUpdate();
    resize();
    this.editing = {commit, cancel: dispose, resize};
    this.setMultilineEditing?.(this.editing, this.node);
    await this.updateComplete;
    this.#editorRef?.focus();
  }

  private attributeEditingCommitted(
      element: Element,
      newText: string,
      oldText: string|null,
      attributeName: string|null,
      moveDirection: string,
      ): void {
    this.editing = null;
    this.#clearDOMNextUpdate = true;

    const moveToNextAttributeIfNeeded = (error?: string|null): void => {
      if (error) {
        this.editingCancelled(element, attributeName);
      }

      if (!moveDirection) {
        return;
      }

      // Search for the attribute's position, and then decide where to move to.
      const attributes = this.node.attributes();
      for (let i = 0; i < attributes.length; ++i) {
        if (attributes[i].name !== attributeName) {
          continue;
        }

        if (moveDirection === 'backward') {
          if (i === 0) {
            if (!this.startEditingTagName()) {
              this.#startEditingInlinedTextNode();
            }
          } else {
            this.triggerEditAttribute(attributes[i - 1].name);
          }
        } else if (i === attributes.length - 1) {
          this.addNewAttribute();
        } else {
          this.triggerEditAttribute(attributes[i + 1].name);
        }
        return;
      }

      // Moving From the "New Attribute" position.
      if (moveDirection === 'backward') {
        if (newText === ' ') {
          // Moving from "New Attribute" that was not edited
          if (attributes.length > 0) {
            this.triggerEditAttribute(attributes[attributes.length - 1].name);
          } else if (!this.startEditingTagName()) {
            this.#startEditingInlinedTextNode();
          }
          // Moving from "New Attribute" that holds new value
        } else if (attributes.length > 1) {
          this.triggerEditAttribute(attributes[attributes.length - 2].name);
        } else if (!this.startEditingTagName()) {
          this.#startEditingInlinedTextNode();
        }
      } else if (moveDirection === 'forward') {
        if (!Platform.StringUtilities.isWhitespace(newText)) {
          this.addNewAttribute();
        } else if (!this.#startEditingInlinedTextNode()) {
          this.startEditingTagName();
        }
      }
    };

    if (attributeName !== null && (attributeName.trim() || newText.trim()) && oldText !== newText) {
      const edit = {attributeName, oldText, newText};
      // The changeTracker has to be resolved before the widget is detached from the DOM.
      const changeTracker = this.changeTracker;
      const editedNode = this.node;
      this.node.setAttribute(attributeName, newText, (error: string|null) => {
        if (!error) {
          Elements.DOMChanges.trackAttributeEdit(changeTracker, editedNode,
                                                 buildChangeSelector(changeTracker, editedNode), edit);
          Badges.UserBadges.instance().recordAction(Badges.BadgeAction.DOM_ELEMENT_OR_ATTRIBUTE_EDITED);
        }
        if (!this.#isBound || this.node !== editedNode || this.editing) {
          return;
        }
        if (!error) {
          this.updateTitle();
        }
        moveToNextAttributeIfNeeded(error);
      });
      return;
    }

    this.updateTitle();
    moveToNextAttributeIfNeeded();
  }

  private tagNameEditingCommitted(
      element: Element,
      newText: string,
      oldText: string|null,
      tagName: string|null,
      moveDirection: string,
      ): void {
    this.editing = null;

    const moveToNextAttributeIfNeeded = (): void => {
      if (this.node.nodeType() === Node.PROCESSING_INSTRUCTION_NODE) {
        this.startEditingProcessingInstructionValue();
        return;
      }

      if (moveDirection === 'backward') {
        if (!this.#startEditingInlinedTextNode()) {
          this.addNewAttribute();
        }
        return;
      }

      if (moveDirection !== 'forward') {
        this.addNewAttribute();
        return;
      }

      const attributes = this.node.attributes();
      if (attributes.length > 0) {
        this.triggerEditAttribute(attributes[0].name);
      } else {
        this.addNewAttribute();
      }
    };

    const cancel = (): void => {
      const closingTagElement = this.distinctClosingTagElement();
      if (closingTagElement) {
        closingTagElement.textContent = '</' + tagName + '>';
      }

      this.editingCancelled(element, tagName);
      moveToNextAttributeIfNeeded();
    };

    newText = newText.trim();
    if (!newText || newText === oldText) {
      cancel();
      return;
    }

    const wasExpanded = this.#expanded;
    // The changeTracker has to be resolved before the widget is detached from the DOM.
    const changeTracker = this.changeTracker;

    this.node.setNodeName(newText, (error, newNode) => {
      if (error || !newNode) {
        cancel();
        return;
      }

      Badges.UserBadges.instance().recordAction(Badges.BadgeAction.DOM_ELEMENT_OR_ATTRIBUTE_EDITED);
      Elements.DOMChanges.trackTagNameEdit(changeTracker, newNode, buildChangeSelector(changeTracker, newNode),
                                           oldText ?? tagName ?? '', newText);
      if (this.selectNodeAfterEdit) {
        this.selectNodeAfterEdit(wasExpanded, error, newNode, moveDirection);
      }
    });
  }

  private textNodeEditingCommitted(
      textNode: SDK.DOMModel.DOMNode,
      _element: Element,
      newText: string,
      _oldText: string|null,
      _context: null,
      moveDirection: string,
      ): void {
    this.editing = null;
    const oldValue = textNode.nodeValue() ?? '';
    // The changeTracker has to be resolved before the widget is detached from the DOM.
    const changeTracker = this.changeTracker;
    const editedNode = this.node;

    const finishEditing = (): void => {
      if (!this.#isBound || this.node !== editedNode || this.editing) {
        return;
      }
      this.#clearDOMNextUpdate = true;
      this.updateTitle();
      if (!moveDirection || this.node.nodeType() !== Node.ELEMENT_NODE) {
        return;
      }
      if (moveDirection === 'backward') {
        this.addNewAttribute();
      } else if (moveDirection === 'forward') {
        if (!this.startEditingTagName()) {
          const attributes = this.node.attributes();
          if (attributes.length > 0) {
            this.triggerEditAttribute(attributes[0].name);
          } else {
            this.addNewAttribute();
          }
        }
      }
    };

    if (oldValue === newText) {
      finishEditing();
      return;
    }

    textNode.setNodeValue(newText, (error?: string|null) => {
      if (!error) {
        Elements.DOMChanges.trackTextNodeEdit(changeTracker, textNode, buildChangeSelector(changeTracker, textNode),
                                              oldValue, newText);
      }
      finishEditing();
    });
  }

  editingCancelled(_element: Element, _tagName: string|null): void {
    this.editing = null;

    // Need to restore attributes structure.
    this.#clearDOMNextUpdate = true;
    this.updateTitle();
  }

  private distinctClosingTagElement(): Element|null {
    // FIXME: Improve the Tree Element / Outline Abstraction to prevent crawling the DOM

    // For an expanded element, the closing tag is rendered by a separate
    // widget in the parent tree, so there is nothing to update here.
    if (this.#expanded) {
      return null;
    }

    // Remaining cases are single line non-expanded elements with a closing
    // tag, or HTML elements without a closing tag (such as <br>). Return
    // null in the case where there isn't a closing tag.
    const tags = this.contentElement.querySelectorAll('.webkit-html-tag');
    return tags.length === 1 ? null : tags[tags.length - 1];
  }

  updateTitle(updateRecord?: Elements.ElementUpdateRecord.ElementUpdateRecord|null): void {
    // If we are editing, return early to prevent canceling the edit.
    // After editing is committed updateTitle will be called.
    if (this.editing) {
      return;
    }
    this.#updateRecord = updateRecord ?? null;
    this.performUpdate();
    this.updateDecorations();

    this.#highlightSearchResults();
  }

  #getLeftIndent(): number {
    if (typeof this.computeLeftIndent === 'function') {
      return this.computeLeftIndent();
    }
    return this.computeLeftIndent ?? 0;
  }

  updateDecorations(): void {
    if (this.isClosingTag) {
      return;
    }

    if (this.node.nodeType() !== Node.ELEMENT_NODE) {
      return;
    }

    void this.#decorationsThrottler.schedule(this.#updateDecorations.bind(this));
  }

  #updateDecorations(): Promise<void> {
    const node = this.node;
    const decoratorExtensions = getRegisteredDecorators();

    const markerToExtension = new Map<string, MarkerDecoratorRegistration>();
    for (const decoratorExtension of decoratorExtensions) {
      markerToExtension.set(decoratorExtension.marker, decoratorExtension);
    }

    const promises: Array<Promise<void>> = [];
    const decorations: Array<{
      title: string,
      color: string,
    }> = [];
    const descendantDecorations: Array<{
      title: string,
      color: string,
    }> = [];
    node.traverseMarkers(visitor);

    function visitor(n: SDK.DOMModel.DOMNode, marker: string): void {
      const extension = markerToExtension.get(marker);
      if (!extension) {
        return;
      }
      promises.push(Promise.resolve(extension.decorator()).then(collectDecoration.bind(null, n)));
    }

    function collectDecoration(n: SDK.DOMModel.DOMNode, decorator: MarkerDecorator): void {
      const decoration = decorator.decorate(n);
      if (!decoration) {
        return;
      }
      (n === node ? decorations : descendantDecorations).push(decoration);
    }

    const updateDecorationsUI = (): void => {
      if (this.isHidden()) {
        return;
      }

      if (!decorations.length && !descendantDecorations.length) {
        if (this.#decorations.length || this.#descendantDecorations.length || this.#decorationsTooltip) {
          this.#decorations = [];
          this.#descendantDecorations = [];
          this.#decorationsTooltip = '';
          this.requestUpdate();
        }
        return;
      }

      this.#decorations = decorations;
      this.#descendantDecorations = descendantDecorations;

      const tooltip: string[] = [];
      for (const decoration of decorations) {
        tooltip.push(decoration.title);
      }
      if (!this.#expanded && descendantDecorations.length) {
        tooltip.push(i18nString(UIStrings.children));
        for (const decoration of descendantDecorations) {
          tooltip.push(decoration.title);
        }
      }
      this.#decorationsTooltip = tooltip.join('\n');
      this.requestUpdate();
    };

    return Promise.all(promises).then(updateDecorationsUI);
  }

  async remove(): Promise<void> {
    if (this.isToggledToHidden?.(this.node)) {
      // Unhide the node before removing. This avoids inconsistent state if the node is restored via undo.
      await this.node.toggleHideElement();
    }
    if (this.node.pseudoType()) {
      return;
    }

    if (!this.node.parentNode || this.node.parentNode.nodeType() === Node.DOCUMENT_NODE) {
      return;
    }
    // The selector has to be resolved before the node is detached from the tree.
    const changeTracker = this.changeTracker;
    const selector = buildChangeSelector(changeTracker, this.node);
    await this.node.removeNode((err: string|null) => {
      if (!err) {
        Elements.DOMChanges.trackNodeRemoval(changeTracker, this.node, selector);
      }
    });
  }

  toggleEditAsHTML(callback?: ((arg0: boolean) => void), startEditing?: boolean): void {
    if (this.editing && this.#editorState) {
      this.editing.commit();
      return;
    }

    if (startEditing === false) {
      return;
    }

    const node = this.node;
    const selectNode = (error: string|null): void => {
      callback?.(!error);
    };

    const commitChange = (initialValue: string, value: string): void => {
      if (initialValue !== value) {
        // The selector has to be resolved before the node is detached from the tree.
        const changeTracker = this.changeTracker;
        const selector = buildChangeSelector(changeTracker, node);
        node.setOuterHTML(value, (error: string|null) => {
          if (!error) {
            Elements.DOMChanges.trackHTMLEdit(changeTracker, node, selector, initialValue, value);
          }
          selectNode(error);
        });
      }
    };

    const disposeCallback = (): void => {
      callback?.(false);
    };

    void node.getOuterHTML()
        .then(outerHTML => this.startEditingAsHTML(commitChange, disposeCallback, outerHTML))
        .catch(disposeCallback);
  }

  #highlightSearchResults(): void {
    this.#clearHighlights();

    if (!this.searchQuery) {
      return;
    }

    const text = this.contentElement.deepTextContent();
    const regexObject = Platform.StringUtilities.createPlainTextSearchRegex(this.searchQuery, 'gi');

    const matchRanges = [];
    let match = regexObject.exec(text);
    while (match) {
      matchRanges.push(new TextUtils.TextRange.SourceRange(match.index, match[0].length));
      match = regexObject.exec(text);
    }

    // Fall back for XPath, etc. matches.
    if (!matchRanges.length) {
      matchRanges.push(new TextUtils.TextRange.SourceRange(0, text.length));
    }

    this.#highlights = Highlighting.HighlightManager.HighlightManager.instance().highlightOrderedTextRanges(
        this.contentElement, matchRanges);
  }

  updateAdorners(): void {
    // TODO: remove adornersThrottler in favour of throttled updated (requestUpdate/performUpdate).
    void this.#adornersThrottler.schedule(this.#updateAdorners.bind(this));
  }

  async #updateAdorners(): Promise<void> {
    if (this.isClosingTag) {
      return;
    }
    const node = this.node;
    const nodeId = node.id;
    let nextLayout: SDK.CSSModel.LayoutProperties|null;
    if (node.nodeType() !== Node.COMMENT_NODE && node.nodeType() !== Node.DOCUMENT_FRAGMENT_NODE &&
        node.nodeType() !== Node.TEXT_NODE && nodeId !== undefined) {
      nextLayout = await node.domModel().cssModel().getLayoutPropertiesFromComputedStyle(nodeId);
      if (this.#node !== node || this.#isClosingTag) {
        return;
      }
    } else {
      nextLayout = null;
    }
    const layoutChanged = !layoutAdornersEqual(this.#layout, nextLayout);
    this.#layout = nextLayout;
    const hadImplicitAnchor = this.#implicitAnchorCandidatesPromise !== null;
    if (node.attributes().some(attr => attr.name === 'popover')) {
      this.#implicitAnchorCandidatesPromise = node.getImplicitAnchorCandidates();
    } else {
      this.#implicitAnchorCandidatesPromise = null;
    }
    const implicitAnchorChanged = hadImplicitAnchor !== (this.#implicitAnchorCandidatesPromise !== null);
    if (layoutChanged || implicitAnchorChanged) {
      this.requestUpdate();
    }
  }

  async #onPopoverAdornerClick(event: Event): Promise<void> {
    event.stopPropagation();
    const node = this.node;
    const nodeId = node.id;
    if (!nodeId) {
      return;
    }
    const candidates = await this.#implicitAnchorCandidatesPromise;
    if (!candidates) {
      return;
    }
    if (candidates.length <= 1) {
      const enable = !this.#popoverAdornerActive;
      const invokerNodeId = enable && candidates.length === 1 ? candidates[0].backendNodeId() : undefined;
      await node.domModel().agent.invoke_forceShowPopover({nodeId, enable, invokerNodeId});
      this.#popoverAdornerActive = enable;
      this.#activePopoverInvokerId = enable ? (invokerNodeId ?? null) : null;
      if (this.#popoverAdornerActive) {
        Badges.UserBadges.instance().recordAction(Badges.BadgeAction.MODERN_DOM_BADGE_CLICKED);
      }
      this.onPopoverAdornerToggled?.(node, this.#popoverAdornerActive);
      this.requestUpdate();
      return;
    }

    let activeInvokerId = this.#activePopoverInvokerId;
    if (this.#popoverAdornerActive && activeInvokerId === null && candidates.length > 0) {
      activeInvokerId = candidates[0].backendNodeId();
    }

    let x: number|undefined;
    let y: number|undefined;
    if (event.target instanceof HTMLElement) {
      const rect = event.target.getBoundingClientRect();
      if (event instanceof MouseEvent && (event.clientX || event.clientY)) {
        x = event.clientX;
        y = event.clientY;
      } else {
        x = rect.left;
        y = rect.bottom;
      }
    }

    const contextMenu = new UI.ContextMenu.ContextMenu(event, {
      useSoftMenu: true,
      x,
      y,
      onSoftMenuClosed: () => {
        SDK.OverlayModel.OverlayModel.hideDOMNodeHighlight(SDK.TargetManager.TargetManager.instance());
      },
    });

    const resolvedNodes = await Promise.all(candidates.map(candidate => candidate.resolvePromise()));

    for (let i = 0; i < candidates.length; ++i) {
      const candidate = candidates[i];
      const resolvedNode = resolvedNodes[i];
      const candidateBackendId = candidate.backendNodeId();
      const isActive = this.#popoverAdornerActive && candidateBackendId === activeInvokerId;
      const label = resolvedNode ? formatCandidateLabel(resolvedNode) : '';
      if (!label) {
        continue;
      }
      contextMenu.defaultSection().appendCheckboxItem(
          label,
          async () => {
            if (isActive) {
              await node.domModel().agent.invoke_forceShowPopover({nodeId, enable: false});
              this.#popoverAdornerActive = false;
              this.#activePopoverInvokerId = null;
            } else {
              if (this.#popoverAdornerActive) {
                await node.domModel().agent.invoke_forceShowPopover({nodeId, enable: false});
              }
              await node.domModel().agent.invoke_forceShowPopover({
                nodeId,
                enable: true,
                invokerNodeId: candidateBackendId,
              });
              this.#popoverAdornerActive = true;
              this.#activePopoverInvokerId = candidateBackendId;
              Badges.UserBadges.instance().recordAction(Badges.BadgeAction.MODERN_DOM_BADGE_CLICKED);
            }
            this.onPopoverAdornerToggled?.(node, this.#popoverAdornerActive);
            this.requestUpdate();
          },
          {
            checked: isActive,
            onHover: (hovered: boolean) => {
              if (hovered) {
                candidate.highlight();
              } else {
                SDK.OverlayModel.OverlayModel.hideDOMNodeHighlight(SDK.TargetManager.TargetManager.instance());
              }
            },
            jslogContext: 'implicit-anchor-candidate',
          },
      );
    }

    await contextMenu.show();
  }

  async #onInterestAdornerClick(event: Event): Promise<void> {
    event.stopPropagation();
    const node = this.node;
    const nodeId = node.id;
    if (!nodeId) {
      return;
    }
    await node.domModel().agent.invoke_forceShowInterest({nodeId, enable: !this.#interestAdornerActive});
    this.#interestAdornerActive = !this.#interestAdornerActive;
    if (this.#interestAdornerActive) {
      Badges.UserBadges.instance().recordAction(Badges.BadgeAction.MODERN_DOM_BADGE_CLICKED);
    }
    this.onInterestAdornerToggled?.(node, this.#interestAdornerActive);
    this.requestUpdate();
  }

  #onStartingStyleAdornerClick(event: Event): void {
    event.stopPropagation();
    const node = this.node;
    const nodeId = node.id;
    if (!nodeId) {
      return;
    }
    const model = node.domModel().cssModel();
    if (this.#startingStyleAdornerActive) {
      model.forceStartingStyle(node, false);
    } else {
      model.forceStartingStyle(node, true);
    }
    this.#startingStyleAdornerActive = !this.#startingStyleAdornerActive;
    this.requestUpdate();
  }
}

export const InitialChildrenLimit = 500;
export const MaxEditableTextSize = 10000;

/**
 * A union of HTML4 and HTML5-Draft elements that explicitly
 * or implicitly (for HTML5) forbid the closing tag.
 **/
export const ForbiddenClosingTagElements: Set<string> = new Set<string>([
  'area', 'base',  'basefont', 'br',   'canvas',   'col',  'command', 'embed',  'frame', 'hr',
  'img',  'input', 'keygen',   'link', 'menuitem', 'meta', 'param',   'source', 'track', 'wbr',
]);

/** These tags we do not allow editing their tag name. **/
export const EditTagBlocklist: Set<string> = new Set<string>(['html', 'head', 'body']);

// clang-format off
export const MappedCharToEntity: Map<string, string> = new Map<string, string>([
  ['\xA0', 'nbsp'],
  ['\xAD', 'shy'],
  ['\u2002', 'ensp'],
  ['\u2003', 'emsp'],
  ['\u2009', 'thinsp'],
  ['\u200A', 'hairsp'],
  ['\u200B', 'ZeroWidthSpace'],
  ['\u200C', 'zwnj'],
  ['\u200D', 'zwj'],
  ['\u200E', 'lrm'],
  ['\u200F', 'rlm'],
  ['\u202A', '#x202A'],
  ['\u202B', '#x202B'],
  ['\u202C', '#x202C'],
  ['\u202D', '#x202D'],
  ['\u202E', '#x202E'],
  ['\u2060', 'NoBreak'],
  ['\uFEFF', '#xFEFF'],
]);
// clang-format on

export function convertUnicodeCharsToHTMLEntities(text: string): {
  text: string,
  entityRanges: TextUtils.TextRange.SourceRange[],
} {
  let result = '';
  let lastIndexAfterEntity = 0;
  const entityRanges = [];
  for (let i = 0, size = text.length; i < size; ++i) {
    const char = text.charAt(i);
    if (MappedCharToEntity.has(char)) {
      result += text.substring(lastIndexAfterEntity, i);
      const entityValue = '&' + MappedCharToEntity.get(char) + ';';
      entityRanges.push(new TextUtils.TextRange.SourceRange(result.length, entityValue.length));
      result += entityValue;
      lastIndexAfterEntity = i + 1;
    }
  }
  if (result) {
    result += text.substring(lastIndexAfterEntity);
  }
  return {text: result || text, entityRanges};
}

export interface EditorHandles {
  commit: () => void;
  cancel: () => void;
  resize: () => void;
}

type PersistentOverlay = 'container'|'flex'|'grid';
/** Overlays whose adorner reflects whether the overlay is currently shown. */
type OverlayKind = PersistentOverlay|'scrollSnap';

interface PersistentOverlayOperations {
  isHighlighted(model: SDK.OverlayModel.OverlayModel, nodeId: Protocol.DOM.NodeId): boolean;
  highlight(model: SDK.OverlayModel.OverlayModel, nodeId: Protocol.DOM.NodeId): void;
  hide(model: SDK.OverlayModel.OverlayModel, nodeId: Protocol.DOM.NodeId): void;
}

const PERSISTENT_OVERLAYS: Record<PersistentOverlay, PersistentOverlayOperations> = {
  container: {
    isHighlighted: (model, nodeId) => model.isHighlightedContainerQueryInPersistentOverlay(nodeId),
    highlight: (model, nodeId) => model.highlightContainerQueryInPersistentOverlay(nodeId),
    hide: (model, nodeId) => model.hideContainerQueryInPersistentOverlay(nodeId),
  },
  flex: {
    isHighlighted: (model, nodeId) => model.isHighlightedFlexContainerInPersistentOverlay(nodeId),
    highlight: (model, nodeId) => model.highlightFlexContainerInPersistentOverlay(nodeId),
    hide: (model, nodeId) => model.hideFlexContainerInPersistentOverlay(nodeId),
  },
  grid: {
    isHighlighted: (model, nodeId) => model.isHighlightedGridInPersistentOverlay(nodeId),
    highlight: (model, nodeId) => model.highlightGridInPersistentOverlay(nodeId),
    hide: (model, nodeId) => model.hideGridInPersistentOverlay(nodeId),
  },
};

/**
 * As a privacy measure we are logging elements tree outline as a flat list where every tree item is a
 * child of a tree outline.
 **/
function loggingParentProvider(e: Element): Element|undefined {
  const treeElement = UI.TreeOutline.TreeElement.getTreeElementBylistItemNode(e);
  return treeElement?.treeOutline?.contentElement;
}

VisualLogging.registerParentProvider('elementsTreeOutline', loggingParentProvider);

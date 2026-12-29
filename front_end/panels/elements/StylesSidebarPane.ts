// Copyright 2021 The Chromium Authors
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

// Registers <devtools-icon> and legacy custom elements used in Lit templates.
import '../../ui/kit/kit.js';
import '../../ui/legacy/legacy.js';

import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as Root from '../../core/root/root.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import * as Protocol from '../../generated/protocol.js';
import * as AiCodeCompletion from '../../models/ai_code_completion/ai_code_completion.js';
import * as Bindings from '../../models/bindings/bindings.js';
import * as ChangeTracker from '../../models/change_tracker/change_tracker.js';
import * as ComputedStyle from '../../models/computed_style/computed_style.js';
import * as CodeMirror from '../../third_party/codemirror.next/codemirror.next.js';
import * as TextEditor from '../../ui/components/text_editor/text_editor.js';
import * as InlineEditor from '../../ui/legacy/components/inline_editor/inline_editor.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';
import {AsyncDirective, Directives, html, type LitTemplate, nothing, render} from '../../ui/lit/lit.js';
import * as SettingsUI from '../../ui/settings/settings.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';
import * as PanelsCommon from '../common/common.js';
import * as PanelUtils from '../utils/utils.js';

import * as ElementsComponents from './components/components.js';
import type {CSSAngle} from './CSSAngle.js';
import {ElementsPanel} from './ElementsPanel.js';
import {ElementsSidebarPane} from './ElementsSidebarPane.js';
import {ImagePreviewPopover} from './ImagePreviewPopover.js';
import * as LayersWidget from './LayersWidget.js';
import {StyleEditorWidget} from './StyleEditorWidget.js';
import {
  type ActiveAiSuggestionProperty,
  AtRuleSection,
  BlankStylePropertiesSection,
  FunctionRuleSection,
  HighlightPseudoStylePropertiesSection,
  KeyframePropertiesSection,
  matchesLayerFilter,
  PositionTryRuleSection,
  RegisteredPropertiesSection,
  StylePropertiesSection,
} from './StylePropertiesSection.js';
import {StylePropertyHighlighter} from './StylePropertyHighlighter.js';
import type {StylePropertyData, StylePropertyTreeElement} from './StylePropertyTreeElement.js';
import * as StylesAiCodeCompletionProvider from './StylesAiCodeCompletionProvider.js';
import type {StylesContainer} from './StylesContainer.js';
import stylesSidebarPaneStyles from './stylesSidebarPane.css.js';
import {WebCustomData} from './WebCustomData.js';

const UIStrings = {
  /**
   * @description No matches element text content in the Styles tab of the Elements panel.
   */
  noMatchingSelectorOrStyle: 'No matching selector or style',
  /**
   * @description Text to announce the result of the filter input in the Styles tab of the Elements panel.
   */
  visibleSelectors: '{n, plural, =1 {# visible selector listed below} other {# visible selectors listed below}}',
  /**
   * @description Separator element text content in the Styles tab of the Elements panel.
   * @example {scrollbar-corner} PH1
   */
  pseudoSElement: 'Pseudo ::{PH1} element',
  /**
   * @description Text of a DOM element in the Styles tab of the Elements panel.
   */
  inheritedFroms: 'Inherited from ',
  /**
   * @description Text of an inherited pseudo element in the Styles tab of the Elements panel.
   * @example {highlight} PH1
   */
  inheritedFromSPseudoOf: 'Inherited from ::{PH1} pseudo of ',
  /**
   * @description Tooltip for color values in the Styles tab of the Elements panel.
   * @example {Ctrl} PH1
   * @example {Alt} PH2
   */
  incrementdecrementWithMousewheelOne:
      'Increment/decrement with mousewheel or up/down keys. {PH1}: R ±1, Shift: G ±1, {PH2}: B ±1.',
  /**
   * @description Tooltip for color values in the Styles tab of the Elements panel.
   * @example {Ctrl} PH1
   * @example {Alt} PH2
   */
  incrementdecrementWithMousewheelHundred:
      'Increment/decrement with mousewheel or up/down keys. {PH1}: ±100, Shift: ±10, {PH2}: ±0.1.',
  /**
   * @description Tooltip text that appears when hovering over the rendering button in the Styles tab of the Elements panel.
   */
  toggleRenderingEmulations: 'Toggle common rendering emulations',
  /**
   * @description Rendering emulation option for toggling the automatic dark mode.
   */
  automaticDarkMode: 'Automatic dark mode',
  /**
   * @description Text displayed on layer separators in the Styles tab of the Elements panel.
   */
  layer: 'Layer',
  /**
   * @description Tooltip text for the link in the layer separators that reveals the layer in the layer tree view.
   */
  clickToRevealLayer: 'Click to reveal layer in layer tree',
  /**
   * @description Text to announce that the AI suggestion was accepted.
   * @example {color: blue;} PH1
   */
  aiSuggestionAccepted: '{PH1} Suggestion accepted',
  /**
   * @description Title of the general at-rule section.
   */
  atRuleSection: 'Other @rules',
} as const;

const str_ = i18n.i18n.registerUIStrings('panels/elements/StylesSidebarPane.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
const lockedString = i18n.i18n.lockedString;

// Number of ms elapsed with no keypresses to determine is the input is finished, to announce results
const FILTER_IDLE_PERIOD = 500;
// Minimum number of @property rules for the @property section block to be folded initially
const MIN_FOLDED_SECTIONS_COUNT = 5;
// The number of properties required in a matched styles cascade to trigger IntersectionObserver lazy rendering.
const LAZY_RENDER_THRESHOLD = 200;
/** Title of the registered properties section **/
export const REGISTERED_PROPERTY_SECTION_NAME = '@property';
/** Title of the function section **/
export const FUNCTION_SECTION_NAME = '@function';

// Highlightable properties are those that can be hovered in the sidebar to trigger a specific
// highlighting mode on the current element.
const HIGHLIGHTABLE_PROPERTIES = [
  {mode: 'padding', properties: ['padding']},
  {mode: 'border', properties: ['border']},
  {mode: 'margin', properties: ['margin']},
  {mode: 'gap', properties: ['gap', 'grid-gap']},
  {mode: 'column-gap', properties: ['column-gap', 'grid-column-gap']},
  {mode: 'row-gap', properties: ['row-gap', 'grid-row-gap']},
  {mode: 'grid-template-columns', properties: ['grid-template-columns']},
  {mode: 'grid-template-rows', properties: ['grid-template-rows']},
  {mode: 'grid-template-areas', properties: ['grid-areas']},
  {mode: 'justify-content', properties: ['justify-content']},
  {mode: 'align-content', properties: ['align-content']},
  {mode: 'align-items', properties: ['align-items']},
  {mode: 'flexibility', properties: ['flex', 'flex-basis', 'flex-grow', 'flex-shrink']},
  {mode: 'position-area', properties: ['position-area']},
  {
    mode: 'anchor-positioning',
    properties: [
      'position',
      'position-anchor',
      'position-try',
      'position-try-fallbacks',
      'position-try-order',
      'position-visibility',
    ],
  },
  {
    mode: 'insets',
    properties: [
      'inset',
      'inset-block',
      'inset-block-start',
      'inset-block-end',
      'inset-inline',
      'inset-inline-start',
      'inset-inline-end',
      'top',
      'right',
      'bottom',
      'left',
    ],
  },
];

const DISCLAIMER_TOOLTIP_ID = 'styles-ai-code-completion-disclaimer-tooltip';
const SPINNER_TOOLTIP_ID = 'styles-ai-code-completion-spinner-tooltip';
const CITATIONS_TOOLTIP_ID = 'styles-ai-code-completion-citations-tooltip';

const TOOLBAR_PANE_SLIDE_IN_ANIMATION = 'styles-element-state-pane-slidein';
const TOOLBAR_PANE_SLIDE_OUT_ANIMATION = 'styles-element-state-pane-slideout';

const {classMap, ifDefined, ref, repeat, styleMap} = Directives;
const {widget} = UI.Widget;

export interface SectionViewInput {
  key: object;
  mount: (renderElement: (element: HTMLElement) => void) => () => void;
}

export interface SectionBlockViewInput {
  key: object;
  title: SectionBlockTitle|null;
  expandable: boolean;
  expanded: boolean;
  hidden: boolean;
  layerFilterMatch: boolean;
  sections: SectionViewInput[];
}

class StyleSectionDirective extends AsyncDirective.AsyncDirective {
  #cleanup?: () => void;
  #key?: object;

  render(section: SectionViewInput): unknown {
    let mountedElement: HTMLElement|typeof nothing = nothing;
    const cleanup = section.mount(element => {
      mountedElement = element;
    });
    if (this.#key !== section.key || !this.#cleanup) {
      this.#cleanup?.();
      this.#key = section.key;
      this.#cleanup = cleanup;
    }
    return mountedElement;
  }

  protected override disconnected(): void {
    this.#cleanup?.();
    this.#cleanup = undefined;
    this.#key = undefined;
  }
}

const renderSection = AsyncDirective.directive(StyleSectionDirective);

function sectionBlockTitleClasses(block: SectionBlockViewInput): string[] {
  const classes = ['sidebar-separator'];
  if (block.title?.layerName !== undefined) {
    classes.push('layer-separator');
  }
  if (block.expandable && !block.expanded) {
    classes.push('empty-section');
  }
  return classes;
}

function renderSectionBlockTitleContent(
    block: SectionBlockViewInput,
    onRevealLayer: (layerName: string) => void,
    ): LitTemplate {
  const title = block.title;
  if (!title) {
    return nothing;
  }
  // clang-format off
  if (title.layerName !== undefined) {
    return html`
      <div>${title.text}</div>
      ${title.canRevealLayer ? html`
        <button class=${classMap({link: true, 'filter-match': block.layerFilterMatch})}
            title=${i18nString(UIStrings.clickToRevealLayer)}
            jslog=${VisualLogging.action('css-layers').track({click: true})}
            @click=${() => onRevealLayer(title.layerName ?? '')}>
          ${title.layerName}
        </button>
      ` : html`
        <div>${title.layerName}</div>
      `}
    `;
  }
  return html`
    ${block.expandable ? html`
      <devtools-icon class="section-block-expand-icon"
          name=${block.expanded ? 'triangle-down' : 'triangle-right'}>
      </devtools-icon>
    ` : nothing}
    ${title.text}
    ${title.node ? widget(PanelsCommon.DOMLinkifier.DOMNodeLink, {
      node: title.node,
      options: {preventKeyboardFocus: true},
    }) : nothing}
  `;
  // clang-format on
}

export interface HeaderViewInput {
  showNoMatches: boolean;
  toolbarItems: readonly UI.Toolbar.ToolbarItem[];
  toolbarItemsLocation?: string;
  toolbarPane: UI.Widget.Widget|null;
  toolbarPaneAnimation: string|null;
  onFilterChanged: (text: string) => void;
  onRegexToggled: (toggled: boolean) => void;
  onToolbarPaneAnimationEnd: (animationName: string) => void;
}

const initializedToolbarLocations = new WeakMap<UI.Toolbar.Toolbar, string>();

function renderToolbarAndEmptyState(input: HeaderViewInput): LitTemplate {
  // The sticky toolbar container is marked as `data-sticky-occluder`: comment overlays for rules scrolled
  // under it are clipped (see CommentAnchorResolver).
  // clang-format off
  return html`
    <div class="styles-sidebar-pane-toolbar-container" role="toolbar" data-sticky-occluder>
      <div class="hbox styles-sidebar-pane-toolbar">
        <devtools-toolbar class="styles-pane-toolbar" role="presentation" ${ref(element => {
          if (element instanceof UI.Toolbar.Toolbar) {
            if (input.toolbarItemsLocation && initializedToolbarLocations.get(element) !== input.toolbarItemsLocation) {
              initializedToolbarLocations.set(element, input.toolbarItemsLocation);
              void element.appendItemsAtLocation(input.toolbarItemsLocation);
            }
            for (const item of input.toolbarItems) {
              if (!element.hasItem(item)) {
                element.appendToolbarItem(item);
              }
            }
          }
        })}>
          <devtools-toolbar-input type="filter" regex style="flex-grow: 1; flex-shrink: 1;"
              @change=${(event: CustomEvent<string>) => input.onFilterChanged(event.detail)}
              @regextoggle=${(event: CustomEvent<boolean>) => input.onRegexToggled(event.detail)}>
          </devtools-toolbar-input>
        </devtools-toolbar>
      </div>
      <div class="styles-sidebar-toolbar-pane-container">
        <div class="styles-sidebar-toolbar-pane"
            style=${styleMap({'animation-name': input.toolbarPaneAnimation ?? undefined})}
            @animationend=${(event: AnimationEvent) => input.onToolbarPaneAnimationEnd(event.animationName)}>
          ${widget(UI.Widget.WrapperWidget, {widget: input.toolbarPane})}
        </div>
      </div>
    </div>
    <div class="gray-info-message" ?hidden=${!input.showNoMatches}>
      ${input.showNoMatches ? i18nString(UIStrings.noMatchingSelectorOrStyle) : nothing}
    </div>`;
  // clang-format on
}

function renderSectionBlockTitle(
    block: SectionBlockViewInput,
    onToggleSectionBlock: (blockKey: object) => void,
    onRevealLayer: (layerName: string) => void,
    onRef?: (el: Element|undefined) => void,
    ): LitTemplate {
  const title = block.title;
  if (!title) {
    return nothing;
  }
  // clang-format off
  return html`
    <div class=${sectionBlockTitleClasses(block).join(' ')} ?hidden=${block.hidden}
        jslog=${title.jslogContext ? VisualLogging.sectionHeader(title.jslogContext) : nothing}
        role=${ifDefined(block.expandable ? 'button' : undefined)}
        tabindex=${ifDefined(block.expandable ? 0 : undefined)}
        aria-expanded=${ifDefined(block.expandable ? (block.expanded ? 'true' : 'false') : undefined)}
        @click=${block.expandable ? () => onToggleSectionBlock(block.key) : nothing}
        @keydown=${block.expandable ? (event: KeyboardEvent) => {
          if (!event.isComposing && Platform.KeyboardUtilities.isEnterOrSpaceKey(event)) {
            event.consume(true);
            onToggleSectionBlock(block.key);
          }
        } : nothing}
        ${onRef ? ref(onRef) : nothing}>
      ${renderSectionBlockTitleContent(block, onRevealLayer)}
    </div>
  `;
  // clang-format on
}

export interface ViewInput extends HeaderViewInput {
  isEditingStyle: boolean;
  showSpinner: boolean;
  sectionBlocks: SectionBlockViewInput[];
  onNavigateSection: (key: string) => boolean;
  onSectionsFocusChanged: () => void;
  onCopy: () => void;
  onToggleSectionBlock: (blockKey: object) => void;
  onRevealLayer: (layerName: string) => void;
}

export interface ViewOutput {
  sectionsHaveFocus?: () => boolean;
  highlightSectionBlock?: (blockKey: object) => void;
}

const blockTitleElements = new WeakMap<object, HTMLElement>();

export const DEFAULT_VIEW = (input: ViewInput, output: ViewOutput, target: HTMLElement|DocumentFragment): void => {
  output.highlightSectionBlock = blockKey => {
    const el = blockTitleElements.get(blockKey);
    if (el) {
      PanelUtils.PanelUtils.highlightElement(el);
    }
  };
  // clang-format off
  render(html`
    <style>${stylesSidebarPaneStyles}</style>
    <div class=${classMap({'styles-pane': true, 'is-editing-style': input.isEditingStyle})} style="display: contents">
      ${renderToolbarAndEmptyState(input)}
      <div class="vbox" role="list"
          @keydown=${(event: KeyboardEvent) => {
            if (!event.isComposing && input.onNavigateSection(event.key)) {
              event.consume(true);
            }
          }}
          @focusin=${input.onSectionsFocusChanged}
          @focusout=${input.onSectionsFocusChanged}
          ${ref(element => {
            if (element instanceof HTMLElement) {
              output.sectionsHaveFocus = () => element.hasFocus();
            } else {
              output.sectionsHaveFocus = undefined;
            }
          })}>
        ${repeat(input.sectionBlocks, block => block.key, block => html`
          ${renderSectionBlockTitle(block, input.onToggleSectionBlock, input.onRevealLayer, el => {
            if (el instanceof HTMLElement) {
              blockTitleElements.set(block.key, el);
            } else {
              blockTitleElements.delete(block.key);
            }
          })}
          ${repeat(block.sections, section => section.key, section => html`${renderSection(section)}`)}
        `)}
        ${input.showSpinner ? html`<span class="spinner"></span>` : nothing}
      </div>
    </div>`, target, {
    container: {
      classes: ['flex-none'],
      listeners: {copy: input.onCopy},
    },
  });
  // clang-format on
};

export type View = typeof DEFAULT_VIEW;

const StylesSidebarPaneBase: Common.ObjectWrapper.EventMixin<EventTypes, typeof ElementsSidebarPane<ShadowRoot>> =
    Common.ObjectWrapper.eventMixin(
        ElementsSidebarPane<ShadowRoot>,
    );

export class StylesSidebarPane extends StylesSidebarPaneBase implements StylesContainer {
  private matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles|null = null;
  private currentToolbarPane: UI.Widget.Widget|null = null;
  private animatedToolbarPane: UI.Widget.Widget|null = null;
  private pendingWidget: UI.Widget.Widget|null = null;
  private pendingWidgetToggle: UI.Toolbar.ToolbarToggle|null = null;
  #toolbarPaneAnimation: string|null = null;
  private lastFilterChange: number|null = null;
  private visibleSections: number|null = null;
  #showNoMatches = false;
  #showSpinner = false;
  readonly #view: View;
  readonly #viewOutput: ViewOutput = {};
  #requestedCascadeGeneration = 0;
  #completedCascadeGeneration = 0;
  #pendingViewUpdate = false;
  readonly #toolbarItems: UI.Toolbar.ToolbarItem[] = [];
  #hasRenderedOnce = false;
  #removedSectionElements: Set<Node>|null = null;
  readonly #onSectionBlockExpandedChanged = (): void => this.#requestViewUpdate();
  sectionByElement: WeakMap<Node, StylePropertiesSection> = new WeakMap<Node, StylePropertiesSection>();
  readonly #swatchPopoverHelper = new InlineEditor.SwatchPopoverHelper.SwatchPopoverHelper();
  readonly linkifier: Components.Linkifier.Linkifier =
      new Components.Linkifier.Linkifier(MAX_LINK_LENGTH, /* useLinkDecorator */ true);

  private readonly decorator: StylePropertyHighlighter;

  private lastRevealedProperty: SDK.CSSProperty.CSSProperty|null = null;
  private userOperation = false;
  isEditingStyle = false;
  #filterRegex: RegExp|null = null;
  #filterUpdateScheduled = false;
  #isRegex = false;
  #filterText = '';
  private isActivePropertyHighlighted = false;
  private initialUpdateCompleted = false;
  hasMatchedStyles = false;
  sectionBlocks: SectionBlock[] = [];
  #allKnownBlocks = new Map<string, SectionBlock>();
  #lastNode: SDK.DOMModel.DOMNode|null = null;
  private needsForceUpdate = false;
  private isSuppressingResets = false;
  private readonly resizeThrottler = new Common.Throttler.Throttler(100);
  private readonly resetUpdateThrottler = new Common.Throttler.Throttler(500);
  private readonly computedStyleUpdateThrottler = new Common.Throttler.Throttler(500);

  private scrollerElement?: Element;
  private readonly boundOnScroll: (event: Event) => void;

  private readonly imagePreviewPopover: ImagePreviewPopover;
  #webCustomData?: WebCustomData;

  activeCSSAngle: CSSAngle|null = null;
  #updateAbortController?: AbortController;
  #updateComputedStylesAbortController?: AbortController;

  aiCodeCompletionConfig?: TextEditor.AiCodeCompletionProvider.AiCodeCompletionConfig;
  aiCodeCompletionProvider?: StylesAiCodeCompletionProvider.StylesAiCodeCompletionProvider;
  #aiCodeCompletionSummaryToolbarContainer?: HTMLElement;
  #aiCodeCompletionSummaryToolbar?: PanelsCommon.AiCodeCompletionSummaryToolbar.AiCodeCompletionSummaryToolbar;
  #aiCodeCompletionEnabled = false;
  #shouldRenderLazily = false;
  #lazyRenderObserver?: IntersectionObserver;
  #lazyRenderCallbacks = new WeakMap<Element, () => void>();
  #elementsForSyncViewportCheck: Element[] = [];
  #updateId = 0;
  #changeTracker?: ChangeTracker.ChangeTracker.ChangeTracker;
  onInitialUpdateCompleted?: () => void;
  onStylesUpdateCompleted?: (hasMatchedStyles: boolean) => void;

  constructor(computedStyleModel: ComputedStyle.ComputedStyleModel.ComputedStyleModel,
              changeTracker?: ChangeTracker.ChangeTracker.ChangeTracker, view?: View);
  constructor(element?: HTMLElement, view?: View);
  constructor(
      elementOrModel?: HTMLElement|ComputedStyle.ComputedStyleModel.ComputedStyleModel,
      changeTrackerOrView?: ChangeTracker.ChangeTracker.ChangeTracker|View,
      view: View = DEFAULT_VIEW,
  ) {
    const element = elementOrModel instanceof HTMLElement ? elementOrModel : undefined;
    const computedStyleModel = elementOrModel instanceof ComputedStyle.ComputedStyleModel.ComputedStyleModel ?
        elementOrModel :
        new ComputedStyle.ComputedStyleModel.ComputedStyleModel();
    const changeTracker = typeof changeTrackerOrView === 'function' ? undefined : changeTrackerOrView;
    const resolvedView = typeof changeTrackerOrView === 'function' ? changeTrackerOrView : view;
    super(computedStyleModel, {delegatesFocus: true, useShadowDom: 'pure'}, element);
    this.#changeTracker = changeTracker;
    this.#view = resolvedView;
    this.setMinimumSize(96, 26);
    Common.Settings.Settings.instance()
        .resolve(SDK.SDKSettings.textEditorIndentSettingDescriptor)
        .addChangeListener(this.requestUpdate, this);
    Common.Settings.Settings.instance()
        .resolve(SettingsUI.ElementsSettings.collapseNonContributingCSSRulesSettingDescriptor)
        .addChangeListener(this.updateCollapsedSectionsSetting, this);
    Common.Settings.Settings.instance()
        .resolve(SettingsUI.ElementsSettings.showInactiveCSSRulesSettingDescriptor)
        .addChangeListener(this.requestUpdate, this);

    this.#swatchPopoverHelper.addEventListener(InlineEditor.SwatchPopoverHelper.Events.WILL_SHOW_POPOVER,
                                               this.hideAllPopovers, this);
    this.linkifier.addEventListener(Components.Linkifier.Events.LIVE_LOCATION_UPDATED, this.#onLiveLocationUpdated,
                                    this);
    this.decorator = new StylePropertyHighlighter(this);

    UI.Context.Context.instance().addFlavorChangeListener(SDK.DOMModel.DOMNode, this.forceUpdate, this);

    this.boundOnScroll = this.onScroll.bind(this);
    this.imagePreviewPopover =
        new ImagePreviewPopover(this.element,
                                event => {
                                  const link = event.composedPath()[0];
                                  if (link instanceof Element) {
                                    return link;
                                  }
                                  return null;
                                },
                                async () => {
                                  const features = await Components.ImagePreview.loadPrecomputedFeatures(this.node());
                                  return features;
                                });

    UI.ViewManager.ViewManager.instance().addEventListener(UI.ViewManager.Events.VIEW_VISIBILITY_CHANGED, event => {
      if (event.data.revealedViewId === 'animations' || event.data.hiddenViewId === 'animations') {
        this.#scheduleResetUpdateIfNotEditing();
      }
    });

    if (AiCodeCompletion.AiCodeCompletion.AiCodeCompletion.isAiCodeCompletionStylesAvailable()) {
      this.aiCodeCompletionConfig = {
        completionContext: {},
        generationContext: {},
        onFeatureEnabled: () => {
          this.#aiCodeCompletionEnabled = true;
          this.#createAiCodeCompletionSummaryToolbar();
        },
        onFeatureDisabled: () => {
          this.#aiCodeCompletionEnabled = false;
          this.#cleanupAiCodeCompletion();
        },
        onSuggestionAccepted: this.#onAiCodeCompletionSuggestionAccepted.bind(this),
        onRequestTriggered: this.#onAiCodeCompletionRequestTriggered.bind(this),
        onResponseReceived: this.#onAiCodeCompletionResponseReceived.bind(this),
        disclaimerTooltipId: DISCLAIMER_TOOLTIP_ID,
        disclaimerTextVariant: 'styles',
      };
      this.aiCodeCompletionProvider =
          StylesAiCodeCompletionProvider.StylesAiCodeCompletionProvider.createInstance(this.aiCodeCompletionConfig);
    }
  }

  override requestUpdate(): void {
    this.#requestedCascadeGeneration++;
    super.requestUpdate();
  }

  #requestViewUpdate(): void {
    this.#pendingViewUpdate = true;
    super.requestUpdate();
  }

  #buildSectionBlockViewInputs(): SectionBlockViewInput[] {
    return this.sectionBlocks.map(
        block => ({
          key: block,
          title: block.title,
          expandable: block.expandable,
          expanded: block.expanded,
          hidden: block.isHidden(),
          layerFilterMatch:
              Boolean(!block.isHidden() && this.#filterRegex && block.title?.canRevealLayer && block.title.layerName &&
                      matchesLayerFilter(block.title.layerName, this.#filterRegex)),
          sections: block.sections.map(section => ({
                                         key: section,
                                         mount: renderElement => {
                                           renderElement(section.element);
                                           return () => {
                                             if (this.#removedSectionElements) {
                                               this.#removedSectionElements.add(section.element);
                                             } else {
                                               this.#detachWidgetsInSections(new Set<Node>([section.element]));
                                             }
                                           };
                                         },
                                       })),
        }));
  }

  // Section child widgets must be Lit-managed (<devtools-widget>) rather than
  // mounted imperatively via Widget.show(). Lit detaches section.element with
  // .remove() before this runs, so decrementWidgetCounter() would stop at the
  // detached section and leave stale counts on ancestors.
  #detachWidgetsInSections(sectionElements: ReadonlySet<Node>): void {
    for (const child of this.children().slice()) {
      for (let node: Node|null = child.element; node; node = node.parentNodeOrShadowHost()) {
        if (sectionElements.has(node)) {
          child.detach();
          break;
        }
      }
    }
  }

  #onLiveLocationUpdated(): void {
    if (!this.filterRegex() || this.#filterUpdateScheduled) {
      return;
    }
    this.#filterUpdateScheduled = true;
    queueMicrotask(() => {
      if (!this.#filterUpdateScheduled) {
        return;
      }
      this.#filterUpdateScheduled = false;
      if (this.filterRegex()) {
        this.updateFilter();
      }
    });
  }

  get webCustomData(): WebCustomData|undefined {
    if (!this.#webCustomData &&
        Common.Settings.Settings.instance()
            .resolve(SettingsUI.ElementsSettings.showCSSPropertyDocumentationOnHoverSettingDescriptor)
            .get()) {
      // WebCustomData.create() fetches the property docs, so this must happen lazily.
      this.#webCustomData = WebCustomData.create();
    }
    return this.#webCustomData;
  }

  get changeTracker(): ChangeTracker.ChangeTracker.ChangeTracker|undefined {
    // The widget is currently created for non-widget StylesSidebarPane so
    // the changeTracker can be empty, relying on the manual resolution.
    // Note that this only works once the widget is attached to the DOM.
    this.#changeTracker ??=
        UI.Widget.lookupUniverseForElement(this.element)?.get(ChangeTracker.ChangeTracker.ChangeTracker);
    return this.#changeTracker;
  }

  private onScroll(_event: Event): void {
    this.hideAllPopovers();
  }

  swatchPopoverHelper(): InlineEditor.SwatchPopoverHelper.SwatchPopoverHelper {
    return this.#swatchPopoverHelper;
  }

  setUserOperation(userOperation: boolean): void {
    if (userOperation) {
      this.isSuppressingResets = false;
    }
    this.userOperation = userOperation;
  }

  revealProperty(cssProperty: SDK.CSSProperty.CSSProperty): void {
    void this.decorator.highlightProperty(cssProperty);
    this.lastRevealedProperty = cssProperty;
    this.requestUpdate();
  }

  jumpToProperty(propertyName: string, sectionName?: string, blockName?: string): boolean {
    return this.decorator.findAndHighlightPropertyName(propertyName, sectionName, blockName);
  }

  jumpToDeclaration(valueSource: SDK.CSSMatchedStyles.CSSValueSource): void {
    if (valueSource.declaration instanceof SDK.CSSProperty.CSSProperty) {
      this.revealProperty(valueSource.declaration);
    } else {
      this.jumpToProperty('initial-value', valueSource.name, REGISTERED_PROPERTY_SECTION_NAME);
    }
  }

  jumpToSection(sectionName: string, blockName: string, treeScopeDistance?: number): void {
    this.decorator.findAndHighlightSection(sectionName, blockName, treeScopeDistance);
  }

  jumpToSectionBlock(section: string): void {
    this.decorator.findAndHighlightSectionBlock(section);
  }

  jumpToFunctionDefinition(functionName: string, treeScopeDistance: number): void {
    this.jumpToSection(functionName, FUNCTION_SECTION_NAME, treeScopeDistance);
  }

  jumpToFontPaletteDefinition(paletteName: string): void {
    this.jumpToSection(`@font-palette-values ${paletteName}`, i18nString(UIStrings.atRuleSection));
  }

  jumpToCounterStyleDefinition(counterStyleName: string): void {
    this.jumpToSection(`@counter-style ${counterStyleName}`, i18nString(UIStrings.atRuleSection));
  }

  forceUpdate(): void {
    this.needsForceUpdate = true;
    this.#swatchPopoverHelper.hide();
    this.resetCache();
    this.requestUpdate();
  }

  private updateCollapsedSectionsSetting(): void {
    for (const section of this.allSections()) {
      section.updateCollapsedState();
    }
  }

  #navigateSectionByKey(key: string): boolean {
    const activeElement = UI.DOMUtilities.deepActiveElement(this.element.ownerDocument);
    if (!activeElement) {
      return false;
    }
    const section = this.sectionByElement.get(activeElement);
    if (!section) {
      return false;
    }
    let sectionToFocus: (StylePropertiesSection|null)|null = null;
    let willIterateForward = false;
    switch (key) {
      case 'ArrowUp':
      case 'ArrowLeft': {
        sectionToFocus = section.previousSibling() || section.lastSibling();
        willIterateForward = false;
        break;
      }
      case 'ArrowDown':
      case 'ArrowRight': {
        sectionToFocus = section.nextSibling() || section.firstSibling();
        willIterateForward = true;
        break;
      }
      case 'Home': {
        sectionToFocus = section.firstSibling();
        willIterateForward = true;
        break;
      }
      case 'End': {
        sectionToFocus = section.lastSibling();
        willIterateForward = false;
        break;
      }
    }

    if (sectionToFocus && this.#filterRegex) {
      sectionToFocus = sectionToFocus.findCurrentOrNextVisible(/* willIterateForward= */ willIterateForward);
    }
    if (sectionToFocus) {
      sectionToFocus.element.focus();
      return true;
    }
    return false;
  }

  private sectionsContainerFocusChanged(): void {
    this.resetFocus();
  }

  resetFocus(): void {
    // When a styles section is focused, shift+tab should leave the section.
    // Leaving tabIndex = 0 on the first element would cause it to be focused instead.
    if (this.#showNoMatches) {
      return;
    }
    if (this.sectionBlocks[0]?.sections[0]) {
      const firstVisibleSection =
          this.sectionBlocks[0].sections[0].findCurrentOrNextVisible(/* willIterateForward= */ true);
      if (firstVisibleSection) {
        firstVisibleSection.element.tabIndex = this.#viewOutput.sectionsHaveFocus?.() ? -1 : 0;
      }
    }
  }

  onAddButtonLongClick(event: Event): void {
    const cssModel = this.cssModel();
    if (!cssModel) {
      return;
    }
    const headers = cssModel.styleSheetHeaders().filter(styleSheetResourceHeader);

    const contextMenuDescriptors: Array<{
      text: string,
      handler: () => Promise<void>,
    }> = [];
    for (let i = 0; i < headers.length; ++i) {
      const header = headers[i];
      const handler = this.createNewRuleInStyleSheet.bind(this, header);
      contextMenuDescriptors.push({text: Bindings.ResourceUtils.displayNameForURL(header.resourceURL()), handler});
    }

    contextMenuDescriptors.sort(compareDescriptors);

    const contextMenu = new UI.ContextMenu.ContextMenu(event);
    for (let i = 0; i < contextMenuDescriptors.length; ++i) {
      const descriptor = contextMenuDescriptors[i];
      contextMenu.defaultSection().appendItem(descriptor.text, descriptor.handler,
                                              {jslogContext: 'style-sheet-header'});
    }
    contextMenu.footerSection().appendItem('inspector-stylesheet',
                                           this.createNewRuleInViaInspectorStyleSheet.bind(this),
                                           {jslogContext: 'inspector-stylesheet'});
    void contextMenu.show();

    function compareDescriptors(descriptor1: {
      text: string,
      handler: () => Promise<void>,
    },
                                descriptor2: {
                                  text: string,
                                  handler: () => Promise<void>,
                                }): number {
      return Platform.StringUtilities.naturalOrderComparator(descriptor1.text, descriptor2.text);
    }

    function styleSheetResourceHeader(header: SDK.CSSStyleSheetHeader.CSSStyleSheetHeader): boolean {
      return !header.isViaInspector() && !header.isInline && Boolean(header.resourceURL());
    }
  }

  #buildFilterRegex(text: string): RegExp|null {
    if (!text) {
      return null;
    }
    if (this.#isRegex) {
      try {
        return new RegExp(text, 'i');
      } catch {
        // Invalid regex: fall through to plain-text matching.
      }
    }
    return new RegExp(Platform.StringUtilities.escapeForRegExp(text), 'i');
  }

  private onFilterChanged(event: Common.EventTarget.EventTargetEvent<string>): void {
    this.#filterText = event.data;
    this.setFilter(this.#buildFilterRegex(event.data));
  }

  private onRegexToggled(toggled: boolean): void {
    this.#isRegex = toggled;
    this.setFilter(this.#buildFilterRegex(this.#filterText));
  }

  setFilter(regex: RegExp|null): void {
    this.lastFilterChange = Date.now();
    this.#filterRegex = regex;
    this.updateFilter();
    this.resetFocus();
    setTimeout(() => {
      if (this.lastFilterChange) {
        const stillTyping = Date.now() - this.lastFilterChange < FILTER_IDLE_PERIOD;
        if (!stillTyping) {
          UI.ARIAUtils.LiveAnnouncer.alert(this.visibleSections ?
                                               i18nString(UIStrings.visibleSelectors, {n: this.visibleSections}) :
                                               i18nString(UIStrings.noMatchingSelectorOrStyle));
        }
      }
    }, FILTER_IDLE_PERIOD);
  }

  refreshUpdate(editedSection: StylePropertiesSection, editedProperty?: StylePropertyData, force = false): void {
    if (editedProperty) {
      for (const section of this.allSections()) {
        if (section instanceof BlankStylePropertiesSection && section.isBlank) {
          continue;
        }
        section.updateVarFunctions(editedProperty);
      }
    }

    if (this.isEditingStyle && !force) {
      return;
    }
    const node = this.node();
    if (!node) {
      return;
    }

    for (const section of this.allSections()) {
      if (section instanceof BlankStylePropertiesSection && section.isBlank) {
        continue;
      }
      section.update(section === editedSection);
    }

    this.#performSyncViewportCheck();

    if (this.#filterRegex) {
      this.updateFilter();
    }
    this.swatchPopoverHelper().reposition();
    this.nodeStylesUpdatedForTest(node, false);
  }

  override async performUpdate(signal?: AbortSignal): Promise<void> {
    const targetCascadeGeneration = this.#requestedCascadeGeneration;
    const rebuildCascade = targetCascadeGeneration > this.#completedCascadeGeneration || !this.#pendingViewUpdate;
    this.#pendingViewUpdate = false;

    const renderCurrentView = (): void => {
      for (const block of this.sectionBlocks) {
        block.onExpandedChanged = this.#onSectionBlockExpandedChanged;
      }
      const removedSectionElements = new Set<Node>();
      this.#removedSectionElements = removedSectionElements;
      try {
        this.#view(
            {
              isEditingStyle: this.isEditingStyle,
              showNoMatches: this.#showNoMatches,
              showSpinner: this.#showSpinner,
              sectionBlocks: this.#buildSectionBlockViewInputs(),
              toolbarItems: [...this.#toolbarItems],
              toolbarItemsLocation: 'styles-sidebarpane-toolbar',
              toolbarPane: this.currentToolbarPane ?? this.animatedToolbarPane,
              toolbarPaneAnimation: this.#toolbarPaneAnimation,
              onFilterChanged: text => this.onFilterChanged({data: text}),
              onRegexToggled: this.onRegexToggled.bind(this),
              onToolbarPaneAnimationEnd: this.#onToolbarPaneAnimationEnd.bind(this),
              onNavigateSection: this.#navigateSectionByKey.bind(this),
              onSectionsFocusChanged: this.sectionsContainerFocusChanged.bind(this),
              onCopy: this.clipboardCopy.bind(this),
              onToggleSectionBlock: blockKey => {
                const block = this.sectionBlocks.find(candidate => candidate === blockKey);
                if (block) {
                  block.expand(!block.expanded);
                  this.#requestViewUpdate();
                }
              },
              onRevealLayer: layerName => LayersWidget.LayersWidget.instance().revealLayer(layerName),
            },
            this.#viewOutput,
            this.contentElement,
        );
      } finally {
        this.#removedSectionElements = null;
        for (const element of removedSectionElements) {
          if (this.contentElement.contains(element)) {
            removedSectionElements.delete(element);
          }
        }
        if (removedSectionElements.size > 0) {
          this.#detachWidgetsInSections(removedSectionElements);
        }
      }
      this.#hasRenderedOnce = true;
    };

    const postRebuild = rebuildCascade ? await this.#innerDoUpdate(signal, () => {
      if (this.isShowing()) {
        renderCurrentView();
      }
    }) : undefined;
    if (postRebuild) {
      this.#completedCascadeGeneration = Math.max(this.#completedCascadeGeneration, targetCascadeGeneration);
    }
    renderCurrentView();
    postRebuild?.();
    if (postRebuild) {
      // Hide all popovers when scrolling.
      // Styles and Computed panels both have popover (e.g. imagePreviewPopover),
      // so we need to bind both scroll events.
      const scrollerElementLists = this.element.enclosingNodeOrSelfWithClass('style-panes-wrapper')
                                       ?.parentElement?.querySelectorAll('.style-panes-wrapper');
      if (scrollerElementLists && scrollerElementLists.length > 0) {
        for (const element of scrollerElementLists) {
          this.scrollerElement = element;
          this.scrollerElement.addEventListener('scroll', this.boundOnScroll, false);
        }
      }
    }
  }

  async #innerDoUpdate(signal?: AbortSignal, onShowSpinner?: () => void): Promise<(() => void)|undefined> {
    if (!this.initialUpdateCompleted) {
      window.setTimeout(() => {
        if (signal?.aborted) {
          return;
        }
        if (!this.initialUpdateCompleted) {
          // the spinner will get automatically removed when innerRebuildUpdate is called
          this.#showSpinner = true;
          onShowSpinner?.();
        }
      }, 200 /* only spin for loading time > 200ms to avoid unpleasant render flashes */);
    }

    const matchedStyles = await this.fetchMatchedCascade();

    signal?.throwIfAborted();

    this.matchedStyles = matchedStyles;
    const nodeId = this.node()?.id;
    const parentNodeId = this.matchedStyles?.getParentLayoutNodeId();

    const [computedStyles, parentsComputedStyles, computedStyleExtraFields] = await Promise.all([
      this.fetchComputedStylesFor(nodeId),
      this.fetchComputedStylesFor(parentNodeId),
      this.fetchComputedStyleExtraFieldsFor(nodeId),
    ]);

    signal?.throwIfAborted();

    const postRebuildSections = await this.innerRebuildUpdate(signal, this.matchedStyles, computedStyles,
                                                              parentsComputedStyles, computedStyleExtraFields);

    signal?.throwIfAborted();
    if (!postRebuildSections) {
      return undefined;
    }

    const isInitialUpdate = !this.initialUpdateCompleted;
    if (isInitialUpdate) {
      this.initialUpdateCompleted = true;
      this.#toolbarItems.push(this.createRenderingShortcuts());
    }

    return () => {
      postRebuildSections();
      if (isInitialUpdate) {
        this.dispatchEventToListeners(Events.INITIAL_UPDATE_COMPLETED);
        this.onInitialUpdateCompleted?.();
      }

      this.#updateId += 1;
      const currentUpdateId = this.#updateId;

      void UI.Widget.Widget.allUpdatesComplete.then(() => {
        if (this.#updateId === currentUpdateId) {
          this.nodeStylesUpdatedForTest((this.node() as SDK.DOMModel.DOMNode), true);
          this.dispatchEventToListeners(Events.STYLES_UPDATE_COMPLETED, {hasMatchedStyles: this.hasMatchedStyles});
          this.onStylesUpdateCompleted?.(this.hasMatchedStyles);
        }
      });
    };
  }

  getRegisteredPropertyDetails(matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles, variableName: string):
      ElementsComponents.CSSVariableValueView.RegisteredPropertyDetails|undefined {
    const registration = matchedStyles.getRegisteredProperty(variableName);
    const goToDefinition = (): void => this.jumpToSection(variableName, REGISTERED_PROPERTY_SECTION_NAME);
    return registration ? {registration, goToDefinition} : undefined;
  }

  getVariableParserError(matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles,
                         variableName: string): ElementsComponents.CSSVariableValueView.RegisteredPropertyDetails|null {
    return this.getRegisteredPropertyDetails(matchedStyles, variableName) ?? null;
  }

  private async fetchComputedStylesFor(nodeId: Protocol.DOM.NodeId|undefined): Promise<Map<string, string>|null> {
    const node = this.node();
    if (node === null || nodeId === undefined) {
      return null;
    }
    return await node.domModel().cssModel().getComputedStyle(nodeId);
  }

  private async fetchComputedStyleExtraFieldsFor(nodeId: Protocol.DOM.NodeId|
                                                 undefined): Promise<Protocol.CSS.ComputedStyleExtraFields|null> {
    const node = this.node();
    if (node === null || nodeId === undefined) {
      return null;
    }
    return await node.domModel().cssModel().getComputedStyleExtraFields(nodeId);
  }

  override onResize(): void {
    void this.resizeThrottler.schedule(this.#resize.bind(this));
  }

  #resize(): Promise<void> {
    const width = this.element.getBoundingClientRect().width + 'px';
    this.allSections().forEach(section => {
      section.propertiesTreeOutline.element.style.width = width;
    });
    this.hideAllPopovers();
    return Promise.resolve();
  }

  private resetCache(): void {
    this.isSuppressingResets = false;
    const cssModel = this.cssModel();
    if (cssModel) {
      cssModel.discardCachedMatchedCascade();
    }
  }

  private fetchMatchedCascade(): Promise<SDK.CSSMatchedStyles.CSSMatchedStyles|null> {
    const node = this.node();
    if (!node || !this.cssModel()) {
      return Promise.resolve((null as SDK.CSSMatchedStyles.CSSMatchedStyles | null));
    }

    const cssModel = this.cssModel();
    if (!cssModel) {
      return Promise.resolve(null);
    }
    return cssModel.cachedMatchedCascadeForNode(node).then(validateStyles.bind(this));

    function validateStyles(this: StylesSidebarPane, matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles|null):
        SDK.CSSMatchedStyles.CSSMatchedStyles|null {
      return matchedStyles && matchedStyles.node() === this.node() ? matchedStyles : null;
    }
  }

  setEditingStyle(editing: boolean): void {
    if (this.isEditingStyle === editing) {
      return;
    }
    this.isEditingStyle = editing;
    this.#requestViewUpdate();
    if (!editing) {
      this.setActiveProperty(null);
    }
  }

  setActiveProperty(propertyData: StylePropertyData|null): void {
    if (this.isEditingStyle) {
      return;
    }
    if (this.isActivePropertyHighlighted) {
      SDK.OverlayModel.OverlayModel.hideDOMNodeHighlight(SDK.TargetManager.TargetManager.instance());
    }
    this.isActivePropertyHighlighted = false;

    const node = this.node();
    if (!node) {
      return;
    }

    if (!propertyData || propertyData.overloaded() || propertyData.inherited()) {
      return;
    }

    const rule = propertyData.property.ownerStyle.parentRule;
    const selectorList = (rule instanceof SDK.CSSRule.CSSStyleRule) ? rule.selectorText() : undefined;
    for (const {properties, mode} of HIGHLIGHTABLE_PROPERTIES) {
      if (!properties.includes(propertyData.property.name)) {
        continue;
      }
      node.domModel().overlayModel().highlightInOverlay({node, selectorList}, mode);
      this.isActivePropertyHighlighted = true;
      return;
    }

    const value = propertyData.property.value;
    if (value.includes('anchor(') || value.includes('anchor-size(')) {
      node.domModel().overlayModel().highlightInOverlay({node, selectorList}, 'anchor-positioning');
      this.isActivePropertyHighlighted = true;
    }
  }

  override onCSSModelChanged(
      event: Common.EventTarget.EventTargetEvent<ComputedStyle.ComputedStyleModel.CSSModelChangedEvent>): void {
    const edit = event?.data && 'edit' in event.data ? event.data.edit : null;
    if (edit) {
      for (const section of this.allSections()) {
        section.styleSheetEdited(edit);
      }
      void this.#refreshComputedStyles();
      return;
    }

    this.#resetUpdateIfNotEditing();
  }

  override onComputedStyleChanged(): void {
    if (!Root.Runtime.hostConfig.devToolsAnimationStylesInStylesTab?.enabled) {
      return;
    }

    void this.computedStyleUpdateThrottler.schedule(async () => {
      await this.#updateAnimatedStyles();
      this.handledComputedStyleChangedForTest();
    });
  }

  handledComputedStyleChangedForTest(): void {
  }

  #resetUpdateIfNotEditing(): void {
    if (this.userOperation || this.isEditingStyle) {
      void this.#refreshComputedStyles();
      return;
    }

    this.resetCache();
    this.requestUpdate();
  }

  suppressResets(): void {
    this.isSuppressingResets = true;
  }

  #scheduleResetUpdateIfNotEditing(): void {
    this.scheduleResetUpdateIfNotEditingCalledForTest();

    // Don't schedule if editing; the edit completion will handle the update.
    if (this.userOperation || this.isEditingStyle) {
      return;
    }

    if (this.isSuppressingResets) {
      this.isSuppressingResets = false;
      return;
    }

    void this.resetUpdateThrottler.schedule(async () => {
      this.#resetUpdateIfNotEditing();
    });
  }

  scheduleResetUpdateIfNotEditingCalledForTest(): void {
  }

  #hasAnimatedStyles(animatedStyles: Protocol.CSS.GetAnimatedStylesForNodeResponse): boolean {
    return Boolean(animatedStyles.animationStyles?.length || animatedStyles.transitionsStyle?.cssProperties.length ||
                   animatedStyles.inherited?.some(inherited => inherited.animationStyles?.length ||
                                                      inherited.transitionsStyle?.cssProperties.length));
  }

  async #updateAnimatedStyles(): Promise<void> {
    if (!this.matchedStyles) {
      return;
    }

    const nodeId = this.node()?.id;
    if (!nodeId) {
      return;
    }

    const animatedStyles = await this.cssModel()?.getAnimatedStylesForNode(nodeId);
    if (!animatedStyles) {
      return;
    }

    if (!this.#hasAnimatedStyles(animatedStyles)) {
      // A computed style change that doesn't correspond to any animation is
      // likely to be a change in the matched styles, which is already handled
      // by CSSModelChanged events. We still schedule a reset update here for
      // DevTools garbage collection purposes.
      this.#scheduleResetUpdateIfNotEditing();
      return;
    }

    if (!UI.ViewManager.ViewManager.instance().isViewVisible('animations')) {
      return;
    }

    const updateStyleSection = (currentStyle: SDK.CSSStyleDeclaration.CSSStyleDeclaration|null,
                                newStyle: Protocol.CSS.CSSStyle|null): void => {
      // The newly fetched matched styles contain a new style.
      if (newStyle) {
        // If the number of CSS properties in the new style
        // differs from the current style, it indicates a potential change
        // in property overrides. In this case, re-fetch the entire style
        // cascade to ensure accurate updates.
        if (currentStyle?.allProperties().length !== newStyle.cssProperties.length) {
          this.#scheduleResetUpdateIfNotEditing();
          return;
        }

        // If the number of properties remains the same, update the
        // existing style properties with the new values from the
        // fetched style.
        currentStyle.allProperties().forEach((property, index) => {
          const newProperty = newStyle.cssProperties[index];
          if (!newProperty) {
            return;
          }

          property.setLocalValue(newProperty.value);
        });
      } else if (currentStyle) {
        // If no new style is fetched while a current style exists,
        // it implies the style has been removed (e.g., animation or
        // transition ended). Trigger a reset and update the UI to
        // reflect this change.
        this.#scheduleResetUpdateIfNotEditing();
        return;
      }
    };

    updateStyleSection(this.matchedStyles.transitionsStyle() ?? null, animatedStyles.transitionsStyle ?? null);

    const animationStyles = this.matchedStyles.animationStyles() ?? [];
    const animationStylesPayload = animatedStyles.animationStyles ?? [];
    // There either is a new animation or a previous animation is ended.
    if (animationStyles.length !== animationStylesPayload.length) {
      this.#scheduleResetUpdateIfNotEditing();
      return;
    }

    for (let i = 0; i < animationStyles.length; i++) {
      const currentAnimationStyle = animationStyles[i];
      const nextAnimationStyle = animationStylesPayload[i].style;
      updateStyleSection(currentAnimationStyle ?? null, nextAnimationStyle);
    }

    const inheritedStyles = this.matchedStyles.inheritedStyles() ?? [];
    const currentInheritedTransitionsStyles =
        inheritedStyles.filter(style => style.type === SDK.CSSStyleDeclaration.Type.Transition);
    const newInheritedTransitionsStyles =
        animatedStyles.inherited?.map(inherited => inherited.transitionsStyle)
            .filter(style => style?.cssProperties.some(
                        cssProperty => SDK.CSSMetadata.cssMetadata().isPropertyInherited(cssProperty.name))) ??
        [];
    if (currentInheritedTransitionsStyles.length !== newInheritedTransitionsStyles.length) {
      this.#scheduleResetUpdateIfNotEditing();
      return;
    }

    for (let i = 0; i < currentInheritedTransitionsStyles.length; i++) {
      const currentInheritedTransitionsStyle = currentInheritedTransitionsStyles[i];
      const newInheritedTransitionsStyle = newInheritedTransitionsStyles[i];
      updateStyleSection(currentInheritedTransitionsStyle, newInheritedTransitionsStyle ?? null);
    }

    const currentInheritedAnimationsStyles =
        inheritedStyles.filter(style => style.type === SDK.CSSStyleDeclaration.Type.Animation);
    const newInheritedAnimationsStyles =
        animatedStyles.inherited?.flatMap(inherited => inherited.animationStyles)
            .filter(animationStyle => animationStyle?.style.cssProperties.some(
                        cssProperty => SDK.CSSMetadata.cssMetadata().isPropertyInherited(cssProperty.name))) ??
        [];
    if (currentInheritedAnimationsStyles.length !== newInheritedAnimationsStyles.length) {
      this.#scheduleResetUpdateIfNotEditing();
      return;
    }

    for (let i = 0; i < currentInheritedAnimationsStyles.length; i++) {
      const currentInheritedAnimationsStyle = currentInheritedAnimationsStyles[i];
      const newInheritedAnimationsStyle = newInheritedAnimationsStyles[i]?.style;
      updateStyleSection(currentInheritedAnimationsStyle, newInheritedAnimationsStyle ?? null);
    }
  }

  async #refreshComputedStyles(): Promise<void> {
    this.#updateComputedStylesAbortController?.abort();
    this.#updateAbortController = new AbortController();
    const signal = this.#updateAbortController.signal;
    const matchedStyles = await this.fetchMatchedCascade();
    const nodeId = this.node()?.id;
    const parentNodeId = matchedStyles?.getParentLayoutNodeId();

    const [computedStyles, parentsComputedStyles] =
        await Promise.all([this.fetchComputedStylesFor(nodeId), this.fetchComputedStylesFor(parentNodeId)]);

    if (signal.aborted) {
      return;
    }

    for (const section of this.allSections()) {
      section.setComputedStyles(computedStyles);
      section.setParentsComputedStyles(parentsComputedStyles);
      section.updateAuthoringHint();
    }
  }

  focusedSectionIndex(): number {
    let index = 0;
    for (const block of this.sectionBlocks) {
      for (const section of block.sections) {
        if (section.element.hasFocus()) {
          return index;
        }
        index++;
      }
    }
    return -1;
  }

  continueEditingElement(sectionIndex: number, propertyIndex: number): void {
    const section = this.allSections()[sectionIndex];
    if (section) {
      const element = (section.closestPropertyForEditing(propertyIndex) as StylePropertyTreeElement | null);
      if (!element) {
        section.element.focus();
        return;
      }
      element.startEditingName();
    }
  }

  private async innerRebuildUpdate(signal: AbortSignal|undefined,
                                   matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles|null,
                                   computedStyles: Map<string, string>|null,
                                   parentsComputedStyles: Map<string, string>|null,
                                   computedStyleExtraFields: Protocol.CSS.ComputedStyleExtraFields|
                                   null): Promise<(() => void)|undefined> {
    // ElementsSidebarPane's throttler schedules this method. Usually,
    // rebuild is suppressed while editing (see onCSSModelChanged()), but we need a
    // 'force' flag since the currently running throttler process cannot be canceled.
    if (!this.needsForceUpdate && (this.isEditingStyle || this.userOperation)) {
      return;
    }

    const focusedIndex = this.focusedSectionIndex();

    this.#elementsForSyncViewportCheck = [];
    this.linkifier.reset();
    this.linkifier.addEventListener(Components.Linkifier.Events.LIVE_LOCATION_UPDATED, this.#onLiveLocationUpdated,
                                    this);
    const node = this.node();
    if (this.#lastNode !== node) {
      // Clear inactive styles when a different node is selected.
      this.#allKnownBlocks.clear();
      this.#lastNode = node;
    }

    const prevSections = this.sectionBlocks.map(block => block.sections).flat();

    this.hasMatchedStyles = matchedStyles !== null && node !== null;
    if (!this.hasMatchedStyles) {
      this.needsForceUpdate = false;
      this.sectionBlocks = [];
      this.#showSpinner = false;
      this.#showNoMatches = true;
      return () => {};
    }

    const blocks =
        await this.rebuildSectionsForMatchedStyleRules(signal, (matchedStyles as SDK.CSSMatchedStyles.CSSMatchedStyles),
                                                       computedStyles, parentsComputedStyles, computedStyleExtraFields);

    signal?.throwIfAborted();

    this.needsForceUpdate = false;
    this.sectionBlocks = blocks;

    // Style sections maybe re-created when flexbox editor is activated.
    // With the following code we re-bind the flexbox editor to the new
    // section with the same index as the previous section had.
    const newSections = this.sectionBlocks.map(block => block.sections).flat();
    const styleEditorWidget = StyleEditorWidget.instance();
    const boundSection = styleEditorWidget.getSection();
    if (boundSection) {
      styleEditorWidget.unbindContext();
      for (const [index, prevSection] of prevSections.entries()) {
        if (boundSection === prevSection && index < newSections.length) {
          styleEditorWidget.bindContext(this, newSections[index]);
        }
      }
    }

    let index = 0;
    let elementToFocus: HTMLDivElement|null = null;
    for (const block of this.sectionBlocks) {
      for (const section of block.sections) {
        if (index === focusedIndex) {
          elementToFocus = section.element;
        }
        index++;
      }
    }

    this.#showSpinner = false;
    if (this.#filterRegex) {
      this.#applyFilter();
    } else {
      this.#showNoMatches = this.sectionBlocks.length === 0;
    }

    return () => {
      this.#performSyncViewportCheck();

      if (elementToFocus) {
        elementToFocus.focus();
      }

      if (focusedIndex >= index) {
        this.sectionBlocks[0]?.sections[0]?.element.focus();
      }

      this.sectionsContainerFocusChanged();

      if (this.lastRevealedProperty) {
        void this.decorator.highlightProperty(this.lastRevealedProperty);
        this.lastRevealedProperty = null;
      }

      this.swatchPopoverHelper().reposition();

      // Record the elements tool load time after the sidepane has loaded.
      UI.UIUserMetrics.UIUserMetrics.instance().panelLoaded('elements', 'DevTools.Launch.Elements');

      this.dispatchEventToListeners(Events.STYLES_UPDATE_COMPLETED, {hasMatchedStyles: false});
      this.onStylesUpdateCompleted?.(false);
    };
  }

  private nodeStylesUpdatedForTest(_node: SDK.DOMModel.DOMNode, _rebuild: boolean): void {
    // For sniffing in tests.
  }

  setMatchedStylesForTest(matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles): void {
    this.matchedStyles = matchedStyles;
  }

  setNodeForTest(node: SDK.DOMModel.DOMNode): void {
    if (this.#lastNode !== node) {
      this.#allKnownBlocks.clear();
      this.#lastNode = node;
    }
  }

  private getStyleId(section: StylePropertiesSection): string {
    const style = section.styleInternal;
    const node = section.matchedStyles.isInherited(style) ? section.matchedStyles.nodeForStyle(style) :
                                                            section.matchedStyles.node();
    const nodeId = node?.id ?? '';
    if (style.range) {
      return `${nodeId}:${style.styleSheetId || ''}:${style.range.toString()}`;
    }
    if (style.type === SDK.CSSStyleDeclaration.Type.Inline || style.type === SDK.CSSStyleDeclaration.Type.Attributes) {
      return `${nodeId}:${style.type}`;
    }
    if (style.type === SDK.CSSStyleDeclaration.Type.Animation) {
      return `${nodeId}:${style.type}:${style.animationName() || ''}:${style.cssText}`;
    }
    const parentRule = style.parentRule;
    if (parentRule instanceof SDK.CSSRule.CSSStyleRule) {
      const ruleTypes = parentRule.ruleTypes.join(',');
      const nesting = parentRule.nestingSelectors?.join(',') ?? '';
      const media = parentRule.media.map(m => m.text).join(',');
      const containers = parentRule.containerQueries.map(c => c.text).join(',');
      const supports = parentRule.supports.map(s => s.text).join(',');
      const scopes = parentRule.scopes.map(s => s.text).join(',');
      const layers = parentRule.layers.map(l => l.text).join(',');
      return `${nodeId}:${style.type}:${parentRule.selectorText()}:${ruleTypes}:${nesting}:${media}:${containers}:${
          supports}:${scopes}:${layers}`;
    }
    if (parentRule instanceof SDK.CSSRule.CSSKeyframeRule) {
      return `${nodeId}:${style.type}:${parentRule.parentRuleName()}:${parentRule.key().text}`;
    }
    if (parentRule instanceof SDK.CSSRule.CSSPropertyRule) {
      return `${nodeId}:${style.type}:${parentRule.propertyName().text}`;
    }
    return `${nodeId}:${style.type}:${style.cssText}`;
  }

  rebuildSectionsForMatchedStyleRulesForTest(matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles,
                                             computedStyles: Map<string, string>|null,
                                             parentsComputedStyles: Map<string, string>|null,
                                             computedStyleExtraFields: Protocol.CSS.ComputedStyleExtraFields|
                                             null): Promise<SectionBlock[]> {
    return this.rebuildSectionsForMatchedStyleRules(undefined, matchedStyles, computedStyles, parentsComputedStyles,
                                                    computedStyleExtraFields);
  }

  private async rebuildSectionsForMatchedStyleRules(signal: AbortSignal|undefined,
                                                    matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles,
                                                    computedStyles: Map<string, string>|null,
                                                    parentsComputedStyles: Map<string, string>|null,
                                                    computedStyleExtraFields: Protocol.CSS.ComputedStyleExtraFields|
                                                    null): Promise<SectionBlock[]> {
    const blocks = [new SectionBlock(null, undefined, undefined, 'main')];
    let sectionIdx = 0;
    let lastParentNode: SDK.DOMModel.DOMNode|null = null;

    let lastLayerParent: SectionBlock|undefined = blocks[0];
    let lastLayers: SDK.CSSLayer.CSSLayer[]|null = null;
    let sawLayers = false;

    const addLayerSeparator = (style: SDK.CSSStyleDeclaration.CSSStyleDeclaration): void => {
      const parentRule = style.parentRule;
      if (parentRule instanceof SDK.CSSRule.CSSStyleRule) {
        const layers = parentRule.layers;
        if ((layers.length || lastLayers) && lastLayers !== layers) {
          const block = SectionBlock.createLayerBlock(parentRule, lastLayerParent?.id);
          blocks.push(block);
          lastLayerParent?.childBlocks.push(block);
          sawLayers = true;
          lastLayers = layers;
        }
      }
    };

    // We disable the layer widget initially. If we see a layer in
    // the matched styles we reenable the button.
    LayersWidget.ButtonProvider.instance().item().setVisible(false);
    const animationsPanelVisible = UI.ViewManager.ViewManager.instance().isViewVisible('animations');
    const cssAnimationsOnlyWhenAnimationsTabOpen =
        Common.Settings.Settings.instance()
            .resolve(SettingsUI.ElementsSettings.cssAnimationsOnlyWhenAnimationsTabOpenSettingDescriptor)
            .get();

    let totalProperties = 0;
    for (const style of matchedStyles.nodeStyles()) {
      totalProperties += style.leadingProperties().length;
    }
    // Always render eagerly for layout tests.
    this.#shouldRenderLazily = !Host.InspectorFrontendHost.isUnderTest() && totalProperties > LAZY_RENDER_THRESHOLD;

    const activeStyles = matchedStyles.nodeStyles().filter(style => {
      const isTransitionOrAnimationStyle = style.type === SDK.CSSStyleDeclaration.Type.Transition ||
          style.type === SDK.CSSStyleDeclaration.Type.Animation;
      return !isTransitionOrAnimationStyle || animationsPanelVisible || !cssAnimationsOnlyWhenAnimationsTabOpen;
    });

    for (const style of activeStyles) {
      const isTransitionOrAnimationStyle = style.type === SDK.CSSStyleDeclaration.Type.Transition ||
          style.type === SDK.CSSStyleDeclaration.Type.Animation;

      const parentNode = matchedStyles.isInherited(style) ? matchedStyles.nodeForStyle(style) : null;
      if (parentNode && parentNode !== lastParentNode) {
        lastParentNode = parentNode;
        const block = await SectionBlock.createInheritedNodeBlock(lastParentNode);
        if (signal?.aborted) {
          return [];
        }
        lastLayerParent = block;
        blocks.push(block);
      }

      addLayerSeparator(style);

      const lastBlock = blocks[blocks.length - 1];
      if (lastBlock && (!isTransitionOrAnimationStyle || style.allProperties().length > 0)) {
        const section = new StylePropertiesSection(this, matchedStyles, style, sectionIdx, computedStyles,
                                                   parentsComputedStyles, computedStyleExtraFields);
        sectionIdx++;
        lastBlock.sections.push(section);
      }
    }
    lastLayerParent = undefined;

    const customHighlightPseudoRulesets: Array<{
      highlightName: string | null,
      pseudoType: Protocol.DOM.PseudoType,
      pseudoStyles: SDK.CSSStyleDeclaration.CSSStyleDeclaration[],
    }> = Array.from(matchedStyles.customHighlightPseudoNames()).map(highlightName => {
      return {
        highlightName,
        pseudoType: Protocol.DOM.PseudoType.Highlight,
        pseudoStyles: matchedStyles.customHighlightPseudoStyles(highlightName),
      };
    });

    const otherPseudoRulesets: Array<{
      highlightName: string | null,
      pseudoType: Protocol.DOM.PseudoType,
      pseudoStyles: SDK.CSSStyleDeclaration.CSSStyleDeclaration[],
    }> = [...matchedStyles.pseudoTypes()].map(pseudoType => {
      return {highlightName: null, pseudoType, pseudoStyles: matchedStyles.pseudoStyles(pseudoType)};
    });

    const pseudoRulesets = customHighlightPseudoRulesets.concat(otherPseudoRulesets).sort((a, b) => {
      // We want to show the ::before pseudos first, followed by the remaining pseudos
      // in alphabetical order.
      if (a.pseudoType === Protocol.DOM.PseudoType.Before && b.pseudoType !== Protocol.DOM.PseudoType.Before) {
        return -1;
      }
      if (a.pseudoType !== Protocol.DOM.PseudoType.Before && b.pseudoType === Protocol.DOM.PseudoType.Before) {
        return 1;
      }
      if (a.pseudoType < b.pseudoType) {
        return -1;
      }
      if (a.pseudoType > b.pseudoType) {
        return 1;
      }
      return 0;
    });

    for (const pseudo of pseudoRulesets) {
      lastParentNode = null;
      for (let i = 0; i < pseudo.pseudoStyles.length; ++i) {
        const style = pseudo.pseudoStyles[i];
        const parentNode = matchedStyles.isInherited(style) ? matchedStyles.nodeForStyle(style) : null;

        // Start a new SectionBlock if this is the first rule for this pseudo type, or if this
        // rule is inherited from a different parent than the previous rule.
        if (i === 0 || parentNode !== lastParentNode) {
          lastLayers = null;
          if (parentNode) {
            const block =
                await SectionBlock.createInheritedPseudoTypeBlock(pseudo.pseudoType, pseudo.highlightName, parentNode);
            if (signal?.aborted) {
              return [];
            }
            lastLayerParent = block;
            blocks.push(block);
          } else {
            const block = SectionBlock.createPseudoTypeBlock(pseudo.pseudoType, pseudo.highlightName);
            lastLayerParent = block;
            blocks.push(block);
          }
        }
        lastParentNode = parentNode;

        addLayerSeparator(style);
        const lastBlock = blocks[blocks.length - 1];
        const section = new HighlightPseudoStylePropertiesSection(
            this, matchedStyles, style, sectionIdx, computedStyles, parentsComputedStyles, computedStyleExtraFields);
        sectionIdx++;
        lastBlock.sections.push(section);
      }
    }

    for (const keyframesRule of matchedStyles.keyframes()) {
      const block = SectionBlock.createKeyframesBlock(keyframesRule.name().text);
      for (const keyframe of keyframesRule.keyframes()) {
        block.sections.push(new KeyframePropertiesSection(this, matchedStyles, keyframe.style, sectionIdx));
        sectionIdx++;
      }
      blocks.push(block);
    }

    const atRules = matchedStyles.atRules();
    if (atRules.length > 0) {
      const expandedByDefault = atRules.length <= MIN_FOLDED_SECTIONS_COUNT;
      const block = SectionBlock.createAtRuleBlock(expandedByDefault);
      for (const atRule of atRules) {
        block.sections.push(new AtRuleSection(this, matchedStyles, atRule.style, sectionIdx, expandedByDefault));
        sectionIdx++;
      }
      blocks.push(block);
    }

    for (const positionTryRule of matchedStyles.positionTryRules()) {
      const block = SectionBlock.createPositionTryBlock(positionTryRule.name().text);
      block.sections.push(
          new PositionTryRuleSection(this, matchedStyles, positionTryRule.style, sectionIdx, positionTryRule.active()));
      sectionIdx++;
      blocks.push(block);
    }

    if (matchedStyles.registeredProperties().length > 0) {
      const expandedByDefault = matchedStyles.registeredProperties().length <= MIN_FOLDED_SECTIONS_COUNT;
      const block = SectionBlock.createRegisteredPropertiesBlock(expandedByDefault);
      for (const propertyRule of matchedStyles.registeredProperties()) {
        block.sections.push(new RegisteredPropertiesSection(this, matchedStyles, propertyRule.style(), sectionIdx,
                                                            propertyRule.propertyName(), expandedByDefault));
        sectionIdx++;
      }
      blocks.push(block);
    }

    if (matchedStyles.functionRules().length > 0) {
      const expandedByDefault = matchedStyles.functionRules().length <= MIN_FOLDED_SECTIONS_COUNT;
      const block = SectionBlock.createFunctionBlock(expandedByDefault);
      for (const functionRule of matchedStyles.functionRules()) {
        block.sections.push(new FunctionRuleSection(this, matchedStyles, functionRule.style, functionRule.children(),
                                                    sectionIdx, functionRule.nameWithParameters(), expandedByDefault));
        sectionIdx++;
      }
      blocks.push(block);
    }

    // If we have seen a layer in matched styles we enable
    // the layer widget button.
    if (sawLayers) {
      LayersWidget.ButtonProvider.instance().item().setVisible(true);
    } else if (LayersWidget.LayersWidget.instance().isShowing()) {
      // Since the button for toggling the layers view is now hidden
      // we ensure that the layers view is not currently toggled.
      ElementsPanel.instance().showToolbarPane(null, LayersWidget.ButtonProvider.instance().item());
    }

    const showInactiveCSSRules = Common.Settings.Settings.instance()
                                     .resolve(SettingsUI.ElementsSettings.showInactiveCSSRulesSettingDescriptor)
                                     .get();
    if (!showInactiveCSSRules) {
      return blocks;
    }

    return this.mergeInactiveStyles(blocks, matchedStyles, computedStyles, parentsComputedStyles,
                                    computedStyleExtraFields);
  }

  private mergeInactiveStyles(
      blocks: SectionBlock[],
      matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles,
      computedStyles: Map<string, string>|null,
      parentsComputedStyles: Map<string, string>|null,
      computedStyleExtraFields: Protocol.CSS.ComputedStyleExtraFields|null,
      ): SectionBlock[] {
    const getBlockId = (block: SectionBlock): string => block.id;

    for (const block of blocks) {
      const bid = getBlockId(block);
      const knownBlock = this.#allKnownBlocks.get(bid);
      if (knownBlock) {
        knownBlock.sections = mergeOrderedItems(
            knownBlock.sections,
            block.sections,
            section => this.getStyleId(section),
            (section, active, newSection) => {
              if (active && newSection) {
                section.rebuildWithPayload(matchedStyles, newSection.style(), computedStyles, parentsComputedStyles,
                                           computedStyleExtraFields);
              }
              section.setInactive(!active);
            },
        );
        block.sections = knownBlock.sections;
      }
    }

    const oldBlocks = Array.from(this.#allKnownBlocks.values());
    const finalBlocks = mergeOrderedItems(
        oldBlocks,
        blocks,
        getBlockId,
        (block, active) => {
          if (!active) {
            block.sections.forEach(section => section.setInactive(true));
          }
        },
    );

    this.#allKnownBlocks.clear();
    for (const block of finalBlocks) {
      this.#allKnownBlocks.set(getBlockId(block), block);
    }

    // Restore child relationships using the new tree structure,
    // but pointing to the final instances.
    for (const newBlock of blocks) {
      const finalBlock = this.#allKnownBlocks.get(getBlockId(newBlock));
      if (finalBlock) {
        const newChildBlocks =
            newBlock.childBlocks.map(child => this.#allKnownBlocks.get(getBlockId(child))).filter(b => b !== undefined);
        finalBlock.childBlocks = finalBlock === newBlock ?
            newChildBlocks :
            mergeOrderedItems(finalBlock.childBlocks, newChildBlocks, getBlockId, () => {});
      }
    }

    return finalBlocks;
  }

  async createNewRuleInViaInspectorStyleSheet(): Promise<void> {
    const cssModel = this.cssModel();
    const node = this.node();
    if (!cssModel || !node) {
      return;
    }
    this.setUserOperation(true);

    const styleSheetHeader = await cssModel.requestViaInspectorStylesheet(node.frameId());

    this.setUserOperation(false);
    await this.createNewRuleInStyleSheet(styleSheetHeader);
  }

  private async createNewRuleInStyleSheet(styleSheetHeader: SDK.CSSStyleSheetHeader.CSSStyleSheetHeader|
                                          null): Promise<void> {
    if (!styleSheetHeader) {
      return;
    }

    const contentDataOrError = await styleSheetHeader.requestContentData();
    const lines = TextUtils.ContentData.ContentData.textOr(contentDataOrError, '').split('\n');
    const range = TextUtils.TextRange.TextRange.createFromLocation(lines.length - 1, lines[lines.length - 1].length);

    if (this.sectionBlocks && this.sectionBlocks.length > 0) {
      this.addBlankSection(this.sectionBlocks[0].sections[0], styleSheetHeader, range);
    }
  }

  addBlankSection(insertAfterSection: StylePropertiesSection,
                  styleSheetHeader: SDK.CSSStyleSheetHeader.CSSStyleSheetHeader,
                  ruleLocation: TextUtils.TextRange.TextRange): void {
    const node = this.node();
    const blankSection =
        new BlankStylePropertiesSection(this, insertAfterSection.matchedStyles, node ? node.simpleSelector() : '',
                                        styleSheetHeader, ruleLocation, insertAfterSection.style(), 0);

    let inserted = false;
    for (const block of this.sectionBlocks) {
      const index = block.sections.indexOf(insertAfterSection);
      if (index === -1) {
        continue;
      }
      block.sections.splice(index + 1, 0, blankSection);
      inserted = true;
    }
    this.#requestViewUpdate();
    if (inserted) {
      blankSection.startEditingSelector();
      const insertedAtTop = insertAfterSection === this.sectionBlocks[0]?.sections[0];
      void this.updateComplete.then(() => {
        if (blankSection.element.isConnected) {
          if (insertedAtTop) {
            const scroller = this.element.enclosingNodeOrSelfWithClass('style-panes-wrapper');
            if (scroller) {
              scroller.scrollTop = 0;
            }
          }
          const editable = blankSection.element.querySelector<HTMLElement>('[contenteditable]');
          if (editable) {
            editable.scrollIntoViewIfNeeded(false);
            editable.focus();
            editable.getComponentSelection()?.selectAllChildren(editable);
          }
        }
      });
    }
    let sectionIdx = 0;
    for (const block of this.sectionBlocks) {
      for (const section of block.sections) {
        section.setSectionIdx(sectionIdx);
        sectionIdx++;
      }
    }
  }

  removeSection(section: StylePropertiesSection): void {
    for (const block of this.sectionBlocks) {
      const index = block.sections.indexOf(section);
      if (index === -1) {
        continue;
      }
      block.sections.splice(index, 1);
    }
    this.#requestViewUpdate();
  }

  filterRegex(): RegExp|null {
    return this.#filterRegex;
  }

  #applyFilter(): void {
    this.#filterUpdateScheduled = false;
    let hasAnyVisibleBlock = false;
    let visibleSections = 0;
    for (const block of this.sectionBlocks) {
      visibleSections += block.updateFilter();
      hasAnyVisibleBlock = Boolean(visibleSections) || hasAnyVisibleBlock;
    }
    this.#showNoMatches = !hasAnyVisibleBlock;
    this.visibleSections = visibleSections;
  }

  private updateFilter(): void {
    this.#applyFilter();
    this.#requestViewUpdate();
  }

  override wasShown(): void {
    UI.Context.Context.instance().setFlavor(StylesSidebarPane, this);
    const wasRendered = this.#hasRenderedOnce;
    if (wasRendered) {
      this.resetCache();
    }
    super.wasShown();
    if (!wasRendered) {
      this.#requestViewUpdate();
    }
    if (this.#aiCodeCompletionEnabled && !this.#aiCodeCompletionSummaryToolbar) {
      this.#createAiCodeCompletionSummaryToolbar();
    }
  }

  override willHide(): void {
    this.hideAllPopovers();
    super.willHide();
    UI.Context.Context.instance().setFlavor(StylesSidebarPane, null);
  }

  hideAllPopovers(): void {
    this.#swatchPopoverHelper.hide();
    this.imagePreviewPopover.hide();
    if (this.activeCSSAngle) {
      this.activeCSSAngle.minify();
      this.activeCSSAngle = null;
    }
  }

  getSectionBlockByName(name: string): SectionBlock|undefined {
    return this.sectionBlocks.find(block => block.titleText() === name);
  }

  highlightSectionBlock(block: SectionBlock): void {
    this.#viewOutput.highlightSectionBlock?.(block);
  }

  allSections(): StylePropertiesSection[] {
    let sections: StylePropertiesSection[] = [];
    for (const block of this.sectionBlocks) {
      sections = sections.concat(block.sections);
    }
    return sections;
  }

  private clipboardCopy(): void {
    Host.userMetrics.actionTaken(Host.UserMetrics.Action.StyleRuleCopied);
  }

  showToolbarPane(widget: UI.Widget.Widget|null, toggle: UI.Toolbar.ToolbarToggle|null): void {
    if (this.pendingWidgetToggle) {
      this.pendingWidgetToggle.setToggled(false);
    }
    this.pendingWidgetToggle = toggle;

    if (this.animatedToolbarPane) {
      this.pendingWidget = widget;
    } else {
      this.startToolbarPaneAnimation(widget);
    }

    if (widget && toggle) {
      toggle.setToggled(true);
    }
  }

  appendToolbarItem(item: UI.Toolbar.ToolbarItem): void {
    this.#toolbarItems.push(item);
    this.#requestViewUpdate();
  }

  addStyleUpdateListener(listener: () => void): void {
    this.addEventListener(Events.STYLES_UPDATE_COMPLETED, listener);
  }

  removeStyleUpdateListener(listener: () => void): void {
    this.removeEventListener(Events.STYLES_UPDATE_COMPLETED, listener);
  }

  private startToolbarPaneAnimation(widget: UI.Widget.Widget|null): void {
    if (widget === this.currentToolbarPane) {
      return;
    }

    if (widget && this.currentToolbarPane) {
      this.currentToolbarPane = widget;
      this.#toolbarPaneAnimation = null;
      this.#requestViewUpdate();
      const paneToFocus = widget;
      void this.updateComplete.then(() => {
        if (this.currentToolbarPane === paneToFocus) {
          paneToFocus.focus();
        }
      });
      return;
    }

    this.animatedToolbarPane = widget;

    if (this.currentToolbarPane) {
      this.#toolbarPaneAnimation = TOOLBAR_PANE_SLIDE_OUT_ANIMATION;
    } else if (widget) {
      this.#toolbarPaneAnimation = TOOLBAR_PANE_SLIDE_IN_ANIMATION;
    }
    this.#requestViewUpdate();
  }

  #onToolbarPaneAnimationEnd(animationName: string): void {
    if (!this.#toolbarPaneAnimation || animationName !== this.#toolbarPaneAnimation) {
      return;
    }
    this.#toolbarPaneAnimation = null;
    this.currentToolbarPane = this.animatedToolbarPane;
    this.animatedToolbarPane = null;
    this.#requestViewUpdate();
    if (this.currentToolbarPane) {
      const paneToFocus = this.currentToolbarPane;
      void this.updateComplete.then(() => {
        if (this.currentToolbarPane === paneToFocus) {
          paneToFocus.focus();
        }
      });
    }
    if (this.pendingWidget) {
      const pendingWidget = this.pendingWidget;
      this.pendingWidget = null;
      this.startToolbarPaneAnimation(pendingWidget);
    }
  }

  private createRenderingShortcuts(): UI.Toolbar.ToolbarButton {
    const prefersColorSchemeSetting = Common.Settings.Settings.instance().resolve(
        SDK.SDKSettings.emulatedCSSMediaFeaturePrefersColorSchemeSettingDescriptor);
    const autoDarkModeSetting =
        Common.Settings.Settings.instance().resolve(SDK.SDKSettings.emulateAutoDarkModeSettingDescriptor);
    const decorateStatus = (condition: boolean, title: string): string => `${condition ? '✓ ' : ''}${title}`;

    const button = new UI.Toolbar.ToolbarToggle(i18nString(UIStrings.toggleRenderingEmulations), 'brush',
                                                'brush-filled', undefined, false);
    button.element.setAttribute('jslog', `${VisualLogging.dropDown('rendering-emulations').track({click: true})}`);
    button.element.addEventListener('click', event => {
      const boundingRect = button.element.getBoundingClientRect();
      const menu = new UI.ContextMenu.ContextMenu(event, {
        x: boundingRect.left,
        y: boundingRect.bottom,
      });
      const preferredColorScheme = prefersColorSchemeSetting.get();
      const isLightColorScheme = preferredColorScheme === 'light';
      const isDarkColorScheme = preferredColorScheme === 'dark';
      const isAutoDarkEnabled = autoDarkModeSetting.get();
      const lightColorSchemeOption = decorateStatus(isLightColorScheme, 'prefers-color-scheme: light');
      const darkColorSchemeOption = decorateStatus(isDarkColorScheme, 'prefers-color-scheme: dark');
      const autoDarkModeOption = decorateStatus(isAutoDarkEnabled, i18nString(UIStrings.automaticDarkMode));

      menu.defaultSection().appendItem(lightColorSchemeOption, () => {
        autoDarkModeSetting.set(false);
        prefersColorSchemeSetting.set(isLightColorScheme ? '' : 'light');
        button.setToggled(Boolean(prefersColorSchemeSetting.get()));
      }, {jslogContext: 'prefer-light-color-scheme'});
      menu.defaultSection().appendItem(darkColorSchemeOption, () => {
        autoDarkModeSetting.set(false);
        prefersColorSchemeSetting.set(isDarkColorScheme ? '' : 'dark');
        button.setToggled(Boolean(prefersColorSchemeSetting.get()));
      }, {jslogContext: 'prefer-dark-color-scheme'});
      menu.defaultSection().appendItem(autoDarkModeOption, () => {
        autoDarkModeSetting.set(!isAutoDarkEnabled);
        button.setToggled(Boolean(prefersColorSchemeSetting.get()));
      }, {jslogContext: 'emulate-auto-dark-mode'});

      void menu.show();
      event.stopPropagation();
    }, {capture: true});

    return button;
  }

  #cleanupAiCodeCompletion(): void {
    this.#aiCodeCompletionSummaryToolbar?.detach();
    this.#aiCodeCompletionSummaryToolbarContainer?.remove();
    this.#aiCodeCompletionSummaryToolbarContainer = undefined;
    this.#aiCodeCompletionSummaryToolbar = undefined;
  }

  #createAiCodeCompletionSummaryToolbar(): void {
    if (!this.#aiCodeCompletionEnabled || this.#aiCodeCompletionSummaryToolbar) {
      return;
    }
    const containingPane = this.element.enclosingNodeOrSelfWithClass('style-panes-wrapper') as HTMLElement | null;
    if (!containingPane) {
      return;
    }
    this.#aiCodeCompletionSummaryToolbar =
        new PanelsCommon.AiCodeCompletionSummaryToolbar.AiCodeCompletionSummaryToolbar({
          citationsTooltipId: CITATIONS_TOOLTIP_ID,
          disclaimerTooltipId: DISCLAIMER_TOOLTIP_ID,
          spinnerTooltipId: SPINNER_TOOLTIP_ID,
          disclaimerTextVariant: 'styles',
        });
    this.#aiCodeCompletionSummaryToolbarContainer =
        containingPane.createChild('div', 'ai-code-completion-summary-toolbar-container');
    this.#aiCodeCompletionSummaryToolbarContainer.role = 'toolbar';
    this.#aiCodeCompletionSummaryToolbar.show(this.#aiCodeCompletionSummaryToolbarContainer, undefined, true);
  }

  #onAiCodeCompletionSuggestionAccepted(citations: Host.AidaClient.Citation[]): void {
    if (!this.#aiCodeCompletionSummaryToolbar || citations.length === 0) {
      return;
    }
    const citationsUri = citations.map(citation => citation.uri).filter((uri): uri is string => Boolean(uri));
    this.#aiCodeCompletionSummaryToolbar.updateCitations(citationsUri);
  }

  #onAiCodeCompletionRequestTriggered(): void {
    this.#aiCodeCompletionSummaryToolbar?.setLoading(true);
  }

  #onAiCodeCompletionResponseReceived(): void {
    this.#aiCodeCompletionSummaryToolbar?.setLoading(false);
  }

  trackForLazyRendering(element: Element, callback: () => void): void {
    if (!this.#lazyRenderObserver) {
      this.#lazyRenderObserver = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const cb = this.#lazyRenderCallbacks.get(entry.target);
            if (cb) {
              cb();
              this.untrackForLazyRendering(entry.target);
            }
          }
        }
      }, {rootMargin: '100px'});
    }
    this.#lazyRenderCallbacks.set(element, callback);
    this.#elementsForSyncViewportCheck.push(element);
    this.#lazyRenderObserver.observe(element);
  }

  #performSyncViewportCheck(): void {
    if (!this.#shouldRenderLazily || this.#elementsForSyncViewportCheck.length === 0) {
      this.#elementsForSyncViewportCheck = [];
      return;
    }
    const scrollContainer = this.element.parentElement;
    if (!scrollContainer) {
      this.#elementsForSyncViewportCheck = [];
      return;
    }
    const {top, bottom} = scrollContainer.getBoundingClientRect();
    if (bottom === top) {
      this.#elementsForSyncViewportCheck = [];
      return;
    }
    // Expand the bounding calculation by ±100px to accurately match the {rootMargin: '100px'}
    // option configured on the IntersectionObserver in trackForLazyRendering.
    const viewportTop = top - 100;
    const viewportBottom = bottom + 100;

    const visibleElements: Element[] = [];
    for (const element of this.#elementsForSyncViewportCheck) {
      if (!element.isConnected || !this.#lazyRenderCallbacks.has(element)) {
        continue;
      }
      const rect = element.getBoundingClientRect();
      if (rect.top > viewportBottom) {
        break;
      }
      if (rect.bottom >= viewportTop) {
        visibleElements.push(element);
      }
    }
    this.#elementsForSyncViewportCheck = [];

    for (const element of visibleElements) {
      const callback = this.#lazyRenderCallbacks.get(element);
      if (callback) {
        callback();
        this.untrackForLazyRendering(element);
      }
    }
  }

  shouldRenderLazily(): boolean {
    return this.#shouldRenderLazily;
  }

  untrackForLazyRendering(element: Element): void {
    if (this.#lazyRenderObserver) {
      this.#lazyRenderObserver.unobserve(element);
    }
    this.#lazyRenderCallbacks.delete(element);
  }
}

export const enum Events {
  INITIAL_UPDATE_COMPLETED = 'InitialUpdateCompleted',
  STYLES_UPDATE_COMPLETED = 'StylesUpdateCompleted',
}

export interface StylesUpdateCompletedEvent {
  hasMatchedStyles: boolean;
}

interface CompletionResult extends UI.SuggestBox.Suggestion {
  isCSSVariableColor?: boolean;
}

export interface EventTypes {
  [Events.INITIAL_UPDATE_COMPLETED]: void;
  [Events.STYLES_UPDATE_COMPLETED]: StylesUpdateCompletedEvent;
}

const MAX_LINK_LENGTH = 23;

/**
 * Describes the separator that is rendered above the sections of a {@link SectionBlock}.
 */
export interface SectionBlockTitle {
  /** Text of the separator. For layer separators, this is the "Layer" label. */
  text: string;
  /** Context of the `sectionHeader` visual logging element, if any. */
  jslogContext?: string;
  /** Node to link to after the text, e.g. for blocks of inherited styles. */
  node?: SDK.DOMModel.DOMNode;
  /** Name of the layer, for layer separators. */
  layerName?: string;
  /** Whether the layer name is rendered as a link that reveals the layer in the layer tree. */
  canRevealLayer?: boolean;
}

export class SectionBlock {
  readonly title: SectionBlockTitle|null;
  readonly expandable: boolean;
  sections: StylePropertiesSection[];
  childBlocks: SectionBlock[] = [];
  /** Called when the block is expanded or collapsed, so that the owner can re-render its title. */
  onExpandedChanged?: () => void;
  #expanded = false;
  #hidden = false;
  constructor(title: SectionBlockTitle|null, expandable?: boolean, expandedByDefault?: boolean, readonly id = 'main') {
    this.title = title;
    this.expandable = Boolean(expandable && title);
    this.sections = [];
    this.#expanded = expandedByDefault ?? false;
  }

  get expanded(): boolean {
    return this.#expanded;
  }

  expand(expand: boolean): void {
    if (!this.expandable) {
      return;
    }
    this.#expanded = expand;
    this.sections.forEach(section => section.setVisible(expand));
    this.onExpandedChanged?.();
  }

  static createPseudoTypeBlock(pseudoType: Protocol.DOM.PseudoType, pseudoArgument: string|null): SectionBlock {
    const pseudoArgumentString = pseudoArgument ? `(${pseudoArgument})` : '';
    const pseudoTypeString = `${pseudoType}${pseudoArgumentString}`;
    return new SectionBlock(
        {text: i18nString(UIStrings.pseudoSElement, {PH1: pseudoTypeString}), jslogContext: 'pseudotype'}, false, false,
        `pseudo:${pseudoType}:${pseudoArgument ?? ''}`);
  }

  static async createInheritedPseudoTypeBlock(pseudoType: Protocol.DOM.PseudoType, pseudoArgument: string|null,
                                              node: SDK.DOMModel.DOMNode): Promise<SectionBlock> {
    const pseudoArgumentString = pseudoArgument ? `(${pseudoArgument})` : '';
    const pseudoTypeString = `${pseudoType}${pseudoArgumentString}`;
    return new SectionBlock({
      text: i18nString(UIStrings.inheritedFromSPseudoOf, {PH1: pseudoTypeString}),
      jslogContext: 'inherited-pseudotype',
      node,
    },
                            false, false, `inherited-pseudo:${pseudoType}:${pseudoArgument ?? ''}:${node.id}`);
  }

  static createRegisteredPropertiesBlock(expandedByDefault: boolean): SectionBlock {
    return new SectionBlock({text: REGISTERED_PROPERTY_SECTION_NAME}, true, expandedByDefault, 'registered-properties');
  }

  static createFunctionBlock(expandedByDefault: boolean): SectionBlock {
    return new SectionBlock({text: FUNCTION_SECTION_NAME}, true, expandedByDefault, 'functions');
  }

  static createKeyframesBlock(keyframesName: string): SectionBlock {
    return new SectionBlock({text: `@keyframes ${keyframesName}`, jslogContext: 'keyframes'}, false, false,
                            `keyframes:${keyframesName}`);
  }

  static createAtRuleBlock(expandedByDefault: boolean): SectionBlock {
    return new SectionBlock({text: i18nString(UIStrings.atRuleSection)}, true, expandedByDefault, 'at-rules');
  }

  static createPositionTryBlock(positionTryName: string): SectionBlock {
    return new SectionBlock({text: `@position-try ${positionTryName}`, jslogContext: 'position-try'}, false, false,
                            `position-try:${positionTryName}`);
  }

  static async createInheritedNodeBlock(node: SDK.DOMModel.DOMNode): Promise<SectionBlock> {
    return new SectionBlock({text: i18nString(UIStrings.inheritedFroms), jslogContext: 'inherited', node}, false, false,
                            `inherited-node:${node.id}`);
  }

  static createLayerBlock(rule: SDK.CSSRule.CSSStyleRule, parentBlockId = 'main'): SectionBlock {
    const layers = rule.layers;
    if (!layers.length && rule.origin === Protocol.CSS.StyleSheetOrigin.UserAgent) {
      const name = rule.origin === Protocol.CSS.StyleSheetOrigin.UserAgent ? '\xa0user\xa0agent\xa0stylesheet' :
                                                                             '\xa0implicit\xa0outer\xa0layer';
      return new SectionBlock(
          {text: i18nString(UIStrings.layer), jslogContext: 'layer', layerName: name, canRevealLayer: false}, false,
          false, `layer:${parentBlockId}:${name}`);
    }
    const name = SDK.CSSModel.CSSModel.formatLayerName(layers);
    return new SectionBlock(
        {text: i18nString(UIStrings.layer), jslogContext: 'layer', layerName: name, canRevealLayer: true}, false, false,
        `layer:${parentBlockId}:${name}`);
  }

  updateFilter(): number {
    let numVisibleSections = 0;
    for (const childBlock of this.childBlocks) {
      numVisibleSections += childBlock.updateFilter();
    }
    for (const section of this.sections) {
      numVisibleSections += section.updateFilter() ? 1 : 0;
    }
    if (this.title) {
      this.#hidden = numVisibleSections === 0;
    }
    return numVisibleSections;
  }

  /**
   * Whether the title of this block is hidden because none of its sections match the current filter.
   */
  isHidden(): boolean {
    return this.#hidden;
  }

  /**
   * The text content of the rendered title, or `null` if the block has no title.
   */
  titleText(): string|null {
    if (!this.title) {
      return null;
    }
    return `${this.title.text}${this.title.layerName ?? ''}`;
  }
}

export function quoteFamilyName(familyName: string): string {
  return `'${familyName.replaceAll('\'', '\\\'')}'`;
}

export class CSSPropertyPrompt extends UI.TextPrompt.TextPrompt {
  private readonly isColorAware: boolean;
  private readonly cssCompletions: string[];
  private selectedNodeComputedStyles: Map<string, string>|null;
  private parentNodeComputedStyles: Map<string, string>|null;
  readonly #propertyData: StylePropertyData;
  private isEditingName: boolean;
  private readonly cssVariables: string[];
  aiCodeCompletionProvider?: StylesAiCodeCompletionProvider.StylesAiCodeCompletionProvider;
  private activeAiSuggestionInfo?:
      {citations: Host.AidaClient.Citation[], rpcGlobalId?: Host.AidaClient.RpcGlobalId, sampleId?: number};

  #debouncedTriggerAiCodeCompletion = Common.Debouncer.debounce(() => {
    void this.triggerAiCodeCompletion();
  }, TextEditor.AiCodeCompletionProvider.AIDA_REQUEST_DEBOUNCE_TIMEOUT_MS);

  constructor(propertyData: StylePropertyData, isEditingName: boolean, completions: string[] = []) {
    // Use the same callback both for applyItemCallback and acceptItemCallback.
    super();
    this.initialize(this.buildPropertyCompletions.bind(this), UI.UIUtils.StyleValueDelimiters);
    const cssMetadata = SDK.CSSMetadata.cssMetadata();
    this.isColorAware = SDK.CSSMetadata.cssMetadata().isColorAwareProperty(propertyData.property.name);
    this.cssCompletions = [];
    const node = propertyData.stylesContainer().node();
    if (isEditingName) {
      this.cssCompletions = cssMetadata.allProperties();
      if (node && !node.isSVGNode()) {
        this.cssCompletions = this.cssCompletions.filter(property => !cssMetadata.isSVGProperty(property));
      }
    } else {
      this.cssCompletions = [...completions, ...cssMetadata.getPropertyValues(propertyData.property.name)];
      if (node && cssMetadata.isFontFamilyProperty(propertyData.property.name)) {
        const fontFamilies = node.domModel().cssModel().fontFaces().map(font => quoteFamilyName(font.getFontFamily()));
        this.cssCompletions.unshift(...fontFamilies);
      }
    }

    /**
     * Computed styles cache populated for flexbox features.
     */
    this.selectedNodeComputedStyles = null;
    /**
     * Computed styles cache populated for flexbox features.
     */
    this.parentNodeComputedStyles = null;
    this.#propertyData = propertyData;
    this.isEditingName = isEditingName;
    this.cssVariables = propertyData.matchedStyles().availableCSSVariables(propertyData.property.ownerStyle);
    if (this.cssVariables.length < 1000) {
      this.cssVariables.sort(Platform.StringUtilities.naturalOrderComparator);
    } else {
      this.cssVariables.sort();
    }

    if (!isEditingName) {
      this.disableDefaultSuggestionForEmptyInput();

      // If a CSS value is being edited that has a numeric or hex substring, hint that precision modifier shortcuts are available.
      const cssValueText = propertyData.property.value;
      if (cssValueText) {
        const cmdOrCtrl = Host.Platform.isMac() ? 'Cmd' : 'Ctrl';
        const optionOrAlt = Host.Platform.isMac() ? 'Option' : 'Alt';
        if (cssValueText.match(/#[\da-f]{3,6}$/i)) {
          this.setTitle(i18nString(UIStrings.incrementdecrementWithMousewheelOne, {PH1: cmdOrCtrl, PH2: optionOrAlt}));
        } else if (cssValueText.match(/\d+/)) {
          this.setTitle(
              i18nString(UIStrings.incrementdecrementWithMousewheelHundred, {PH1: cmdOrCtrl, PH2: optionOrAlt}));
        }
      }
    }

    const stylesContainer = this.#propertyData.stylesContainer();
    if (stylesContainer instanceof StylesSidebarPane) {
      this.aiCodeCompletionProvider = stylesContainer.aiCodeCompletionProvider;
      if (this.aiCodeCompletionProvider) {
        this.aiCodeCompletionProvider.getCompletionHint = this.getCompletionHint.bind(this);
        this.aiCodeCompletionProvider.setAiAutoCompletion = this.setAiAutoCompletion.bind(this);
      }
    }
  }

  override onKeyDown(event: Event): void {
    const keyboardEvent = (event as KeyboardEvent);
    switch (keyboardEvent.key) {
      case 'ArrowUp':
      case 'ArrowDown':
      case 'PageUp':
      case 'PageDown':
        if (this.aiCodeCompletionProvider && this.#propertyData.section().activeAiSuggestion) {
          this.setAiAutoCompletion(null);
        }
        if (!this.isSuggestBoxVisible() && this.handleNameOrValueUpDown(keyboardEvent)) {
          keyboardEvent.preventDefault();
          return;
        }
        break;
      case 'Enter': {
        if (keyboardEvent.shiftKey) {
          return;
        }
        // Accept any available autocompletions and advance to the next field.
        const handled = this.tabKeyPressed();
        if (this.aiCodeCompletionProvider && handled) {
          event.consume(true);
        }
        keyboardEvent.preventDefault();
        return;
      }
      case 'Escape':
        if (this.#handleEscape(keyboardEvent)) {
          return;
        }
        break;
      case ' ':
        if (this.isEditingName) {
          // Since property names cannot contain a space
          // we accept available autocompletions for property name when the user presses space.
          this.tabKeyPressed();
          keyboardEvent.preventDefault();
          return;
        }
    }

    super.onKeyDown(keyboardEvent);
  }

  override onMouseWheel(event: Event): void {
    if (this.handleNameOrValueUpDown(event)) {
      event.consume(true);
      return;
    }
    super.onMouseWheel(event);
  }

  override tabKeyPressed(): boolean {
    if (this.aiCodeCompletionProvider) {
      return this.acceptCodeComplete();
    }

    this.acceptAutoComplete();
    // Always tab to the next field.
    return false;
  }

  override onInput(event: Event): void {
    super.onInput(event);
    if (this.aiCodeCompletionProvider) {
      const inputEvent = event as InputEvent;
      const isDeletion = inputEvent.inputType?.startsWith('delete');
      if (isDeletion) {
        this.#debouncedTriggerAiCodeCompletion.cancel();
        this.setAiAutoCompletion(null);
      } else {
        this.#updateAiCodeSuggestion();
        this.#debouncedTriggerAiCodeCompletion();
      }
    }
  }

  override detach(): void {
    this.#debouncedTriggerAiCodeCompletion.cancel();
    super.detach();
  }

  #handleEscape(keyboardEvent: KeyboardEvent): boolean {
    if (!this.aiCodeCompletionProvider || !this.#propertyData.section().activeAiSuggestion) {
      return false;
    }
    keyboardEvent.preventDefault();
    if (this.isSuggestBoxVisible()) {
      this.suggestBox?.hide();
    } else {
      this.setAiAutoCompletion(null);
    }
    // Consume the event to prevent it from bubbling up to cancel the editing session,
    // and return true to prevent TextPrompt from processing it.
    keyboardEvent.consume(true);
    return true;
  }

  private handleNameOrValueUpDown(event: Event): boolean {
    function finishHandler(this: CSSPropertyPrompt, _originalValue: string, _replacementString: string): void {
      // Synthesize property text disregarding any comments, custom whitespace etc.
      void this.#propertyData.applyStyleText(`${this.#propertyData.property.name}: ${this.text()}`, false);
    }

    function customNumberHandler(this: CSSPropertyPrompt, prefix: string, number: number, suffix: string): string {
      if (number !== 0 && !suffix.length &&
          SDK.CSSMetadata.cssMetadata().isLengthProperty(this.#propertyData.property.name) &&
          !this.#propertyData.property.value.toLowerCase().startsWith('calc(')) {
        suffix = 'px';
      }
      return prefix + number + suffix;
    }

    // Handle numeric value increment/decrement only at this point.
    if (!this.isEditingName &&
        UI.UIUtils.handleElementValueModifications(event, this.element(), finishHandler.bind(this),
                                                   this.isValueSuggestion.bind(this), customNumberHandler.bind(this))) {
      return true;
    }

    return false;
  }

  private isValueSuggestion(word: string): boolean {
    if (!word) {
      return false;
    }
    word = word.toLowerCase();
    return this.cssCompletions.indexOf(word) !== -1 || word.startsWith('--');
  }

  private async buildPropertyCompletions(expression: string, query: string,
                                         force?: boolean): Promise<UI.SuggestBox.Suggestions> {
    const lowerQuery = query.toLowerCase();
    const editingVariable = !this.isEditingName && expression.trim().endsWith('var(');
    if (this.isEditingName && expression) {
      const invalidCharsRegex = /["':;,\s()]/;
      if (invalidCharsRegex.test(expression)) {
        return await Promise.resolve([]);
      }
    }

    if (!query && !force && !editingVariable && (this.isEditingName || expression)) {
      return await Promise.resolve([]);
    }

    const prefixResults: CompletionResult[] = [];
    const anywhereResults: CompletionResult[] = [];
    if (!editingVariable) {
      this.cssCompletions.forEach(completion => filterCompletions.call(this, completion, false /* variable */));
      // When and only when editing property names, we also include aliases for autocomplete.
      if (this.isEditingName) {
        SDK.CSSMetadata.cssMetadata().aliasesFor().forEach((canonicalProperty, alias) => {
          const index = alias.toLowerCase().indexOf(lowerQuery);
          if (index !== 0) {
            return;
          }
          const aliasResult: CompletionResult = {
            text: alias,
            priority: SDK.CSSMetadata.cssMetadata().propertyUsageWeight(alias),
            isCSSVariableColor: false,
          };
          const canonicalPropertyResult: CompletionResult = {
            text: canonicalProperty,
            priority: SDK.CSSMetadata.cssMetadata().propertyUsageWeight(canonicalProperty),
            subtitle: `= ${alias}`,  // This explains why this canonicalProperty is prompted.
            isCSSVariableColor: false,
          };
          // We add aliasResult *before* the canonicalProperty one because we want to prompt
          // the alias one first, since it corresponds to what the user has typed.
          prefixResults.push(aliasResult, canonicalPropertyResult);
        });
      }
    }
    const node = this.#propertyData.stylesContainer().node();
    if (this.isEditingName && node) {
      const nameValuePresets = SDK.CSSMetadata.cssMetadata().nameValuePresets(node.isSVGNode());
      nameValuePresets.forEach(preset =>
                                   filterCompletions.call(this, preset, false /* variable */, true /* nameValue */));
    }
    if (this.isEditingName || editingVariable) {
      this.cssVariables.forEach(variable => filterCompletions.call(this, variable, true /* variable */));
    }

    const results = prefixResults.concat(anywhereResults);
    if (!this.isEditingName && !results.length && query.length > 1 && '!important'.startsWith(lowerQuery)) {
      results.push({
        text: '!important',
      });
    }
    const userEnteredText = query.replace('-', '');
    if (userEnteredText && (userEnteredText === userEnteredText.toUpperCase())) {
      for (let i = 0; i < results.length; ++i) {
        if (!results[i].text.startsWith('--')) {
          results[i].text = results[i].text.toUpperCase();
        }
      }
    }

    for (const result of results) {
      if (editingVariable) {
        result.title = result.text;
        result.text += ')';
        continue;
      }
      const valuePreset = SDK.CSSMetadata.cssMetadata().getValuePreset(this.#propertyData.property.name, result.text);
      if (!this.isEditingName && valuePreset) {
        result.title = result.text;
        result.text = valuePreset.text;
        result.selectionRange = {startColumn: valuePreset.startColumn, endColumn: valuePreset.endColumn};
      }
    }

    const ensureComputedStyles = async(): Promise<void> => {
      if (!node || this.selectedNodeComputedStyles) {
        return;
      }
      this.selectedNodeComputedStyles = await node.domModel().cssModel().getComputedStyle(node.id);
      const parentNode = node.parentNode;
      if (parentNode) {
        this.parentNodeComputedStyles = await parentNode.domModel().cssModel().getComputedStyle(parentNode.id);
      }
    };
    for (const result of results) {
      await ensureComputedStyles();
      // Using parent node's computed styles does not work in all cases. For example:
      //
      // <div id="container" style="display: flex;">
      //  <div id="useless" style="display: contents;">
      //    <div id="item">item</div>
      //  </div>
      // </div>
      // TODO(crbug/1139945): Find a better way to get the flex container styles.
      const iconInfo = ElementsComponents.CSSPropertyIconResolver.findIcon(
          this.isEditingName ? result.text : `${this.#propertyData.property.name}: ${result.text}`,
          this.selectedNodeComputedStyles, this.parentNodeComputedStyles);
      if (!iconInfo) {
        continue;
      }
      result.iconTemplate = html`<devtools-icon class="extra-small" name=${iconInfo.iconName} style=${styleMap({
        transform: `rotate(${iconInfo.rotate}deg) scale(${iconInfo.scaleX * 1.1}, ${iconInfo.scaleY * 1.1})`,
        'max-height': 'var(--sys-size-6)',
        'max-width': 'var(--sys-size-6)',
      })}></devtools-icon>`;
    }

    if (this.isColorAware && !this.isEditingName) {
      results.sort((a, b) => {
        if (a.isCSSVariableColor && b.isCSSVariableColor) {
          return 0;
        }
        return a.isCSSVariableColor ? -1 : 1;
      });
    }
    return await Promise.resolve(results);

    function filterCompletions(this: CSSPropertyPrompt, completion: string, variable: boolean,
                               nameValue?: boolean): void {
      const index = completion.toLowerCase().indexOf(lowerQuery);
      const result: CompletionResult = {
        text: completion,
        isCSSVariableColor: false,
      };
      if (variable) {
        const computedValue =
            this.#propertyData.matchedStyles().computeCSSVariable(this.#propertyData.property.ownerStyle, completion);
        if (computedValue) {
          const color = Common.Color.parse(computedValue.value);
          if (color) {
            result.subtitleTemplate = html`<devtools-color-swatch class="suggestion-subtitle"
                style="pointer-events: none;" .color=${color}></devtools-color-swatch>`;
            result.isCSSVariableColor = true;
          } else {
            result.subtitleTemplate = html`<span class="suggestion-subtitle" style="max-width: 100px;"
                title=${computedValue.value}>${computedValue.value}</span>`;
          }
        }
      }
      if (nameValue) {
        result.hideGhostText = true;
      }
      if (index === 0) {
        result.priority = this.isEditingName ? SDK.CSSMetadata.cssMetadata().propertyUsageWeight(completion) : 1;
        prefixResults.push(result);
      } else if (index > -1) {
        anywhereResults.push(result);
      }
    }
  }

  #updateAiCodeSuggestion(): void {
    const activeAiSuggestion = this.#propertyData.section().activeAiSuggestion;
    if (!activeAiSuggestion) {
      return;
    }

    const userInput = this.text();
    const selection = this.element().getComponentSelection();
    if (!selection || selection.rangeCount === 0) {
      return;
    }

    const range = selection.getRangeAt(0);
    const cursorOffset = range.endOffset;
    const currentAiSuggestedText = this.#getAiSuggestionForCurrentPrompt();
    if (!currentAiSuggestedText?.startsWith(userInput) || cursorOffset < activeAiSuggestion.cursorPosition) {
      this.setAiAutoCompletion(null);
      return;
    }
    const hint = this.getCompletionHint();
    if (!hint) {
      return;
    }
    const textWithTopSuggestion = userInput + hint;
    if (textWithTopSuggestion && !currentAiSuggestedText.startsWith(textWithTopSuggestion)) {
      this.setAiAutoCompletion(null);
      return;
    }
  }

  private async triggerAiCodeCompletion(): Promise<void> {
    const selection = this.element().getComponentSelection();
    if (!this.aiCodeCompletionProvider || !selection || selection.rangeCount === 0) {
      return;
    }
    const range = selection.getRangeAt(0);
    const userInput = this.text();
    // Only trigger if caret is at end of text content
    if (range.endOffset < userInput.length) {
      return;
    }
    const cssModel = this.#propertyData.stylesContainer().cssModel();
    if (!cssModel) {
      return;
    }
    await this.aiCodeCompletionProvider.triggerAiCodeCompletion(userInput, range.endOffset, this.isEditingName,
                                                                this.#propertyData.property, cssModel);
  }

  private setAiAutoCompletion(args: {
    text: string,
    from: number,
    startTime: number,
    onImpression: (rpcGlobalId: Host.AidaClient.RpcGlobalId, latency: number, sampleId?: number) => void,
    clearCachedRequest: () => void,
    citations: Host.AidaClient.Citation[],
    rpcGlobalId?: Host.AidaClient.RpcGlobalId,
    sampleId?: number,
  }|null): void {
    if (!args) {
      this.#propertyData.section().activeAiSuggestion = undefined;
      this.activeAiSuggestionInfo = undefined;
      this.applySuggestion(null);
      return;
    }

    if (!this.queryRange) {
      this.queryRange = new TextUtils.TextRange.TextRange(0, 0, 0, this.text().length);
    }

    const properties = this.#getAiSuggestedProperties(args.text);
    if (properties.length === 0) {
      this.#propertyData.section().activeAiSuggestion = undefined;
      this.activeAiSuggestionInfo = undefined;
      return;
    }

    const styleText = properties.map(p => `${p.name}: ${p.value};`).join(' ');
    this.#propertyData.section().activeAiSuggestion = {
      text: styleText,
      properties,
      cursorPosition: args.from,
      clearCachedRequest: args.clearCachedRequest,
      cssProperty: this.#propertyData.property,
    };
    this.activeAiSuggestionInfo = {citations: args.citations, rpcGlobalId: args.rpcGlobalId, sampleId: args.sampleId};
    const latency = performance.now() - args.startTime;
    if (args.rpcGlobalId) {
      args.onImpression(args.rpcGlobalId, latency, args.sampleId);
    }
    UI.ARIAUtils.LiveAnnouncer.status(lockedString(styleText));
  }

  #getAiSuggestedProperties(suggestionText: string): ActiveAiSuggestionProperty[] {
    const cssParser = CodeMirror.css.cssLanguage.parser.configure({top: 'Styles'});
    const parsed = cssParser.parse(suggestionText);
    const properties: ActiveAiSuggestionProperty[] = [];
    parsed.iterate({
      enter: node => {
        if (node.name === 'Declaration') {
          let name = '';
          let value = '';

          const cursor = node.node.cursor();
          if (cursor.firstChild()) {
            do {
              if (cursor.name === ':') {
                name = suggestionText.slice(node.from, cursor.from);
                value = suggestionText.slice(cursor.to, node.to);
              }
            } while (cursor.nextSibling());
          }

          if (name && value) {
            properties.push({
              name: name.trim(),
              value: value.trim(),
            });
          }
        }
      },
    });
    return properties;
  }

  /**
   * Extracts the remaining portion of the suggestion text that follows the
   * user's current input.
   */
  private getCompletionHint(): string|null {
    const topSuggestion = this.isSuggestBoxVisible() ? this.suggestBox?.completion() : null;
    const suggestionText = topSuggestion?.text;
    if (!suggestionText) {
      return null;
    }
    const userInput = this.text();
    let completionHint = suggestionText;
    // Iterate from the longest possible overlap down to the shortest
    for (let i = Math.min(userInput.length, suggestionText.length); i > 0; i--) {
      const overlapCandidate = suggestionText.substring(0, i);
      if (userInput.endsWith(overlapCandidate)) {
        completionHint = suggestionText.slice(i);
        break;
      }
    }
    return completionHint;
  }

  private acceptCodeComplete(): boolean {
    if (this.isSuggestBoxVisible() || this.currentSuggestion()) {
      // accept the suggestion from the traditional autocomplete menu
      this.acceptAutoComplete();

      const textAfterAccept = this.text();
      if (!this.#propertyData.section().activeAiSuggestion?.properties.length) {
        this.setAiAutoCompletion(null);
        // Tab to the next field as suggestion is no longer valid
        return false;
      }

      const suggestionForCurrentPrompt = this.#getAiSuggestionForCurrentPrompt();
      if (!suggestionForCurrentPrompt?.startsWith(textAfterAccept)) {
        this.setAiAutoCompletion(null);
        // Tab to the next field as suggestion is no longer valid
        return false;
      }

      if (suggestionForCurrentPrompt !== textAfterAccept) {
        // Explicitly set the query range as it is cleared during `acceptAutoComplete`
        this.queryRange = new TextUtils.TextRange.TextRange(0, 0, 0, textAfterAccept.length);
        // Re-apply the ghost text for the remainder
        this.applySuggestion({text: suggestionForCurrentPrompt, disableAcceptSuggestionOnStopCharacters: true}, true);
      }
      return true;
    }

    if (!this.#propertyData.section().activeAiSuggestion) {
      // Tab to the next field.
      return false;
    }

    void this.commitAiSuggestion();
    return true;
  }

  async commitAiSuggestion(): Promise<void> {
    const suggestionText = this.#propertyData.section().activeAiSuggestion?.text;
    await this.#propertyData.section().commitActiveAiSuggestion();
    if (this.activeAiSuggestionInfo) {
      this.aiCodeCompletionProvider?.onSuggestionAccepted(this.activeAiSuggestionInfo.citations,
                                                          this.activeAiSuggestionInfo.rpcGlobalId,
                                                          this.activeAiSuggestionInfo.sampleId);
    }
    if (suggestionText) {
      UI.ARIAUtils.LiveAnnouncer.status(i18nString(UIStrings.aiSuggestionAccepted, {PH1: suggestionText}));
    }
    // Clear state and return
    this.setAiAutoCompletion(null);
  }

  #getAiSuggestionForCurrentPrompt(): string|undefined {
    const suggestionForCurrentElement = this.#propertyData.section().activeAiSuggestion?.properties[0];
    if (!suggestionForCurrentElement) {
      return;
    }

    const suggestionForCurrentPrompt =
        this.isEditingName ? suggestionForCurrentElement.name : suggestionForCurrentElement.value;
    return suggestionForCurrentPrompt;
  }
}

export function unescapeCssString(input: string): string {
  // https://drafts.csswg.org/css-syntax/#consume-escaped-code-point
  const reCssEscapeSequence = /(?<!\\)\\(?:([a-fA-F0-9]{1,6})|(.))[\n\t\x20]?/gs;
  return input.replace(reCssEscapeSequence, (_, $1, $2) => {
    if ($2) {  // Handle the single-character escape sequence.
      return $2;
    }
    // Otherwise, handle the code point escape sequence.
    const codePoint = parseInt($1, 16);
    const isSurrogate = 0xD800 <= codePoint && codePoint <= 0xDFFF;
    if (isSurrogate || codePoint === 0x0000 || codePoint > 0x10FFFF) {
      return '\uFFFD';
    }
    return String.fromCodePoint(codePoint);
  });
}

export function escapeUrlAsCssComment(urlText: string): string {
  const url = new URL(urlText);
  if (url.search) {
    return `${url.origin}${url.pathname}${url.search.replaceAll('*/', '*%2F')}${url.hash}`;
  }
  return url.toString();
}

/**
 * Merges a newly active list of items with an existing (previously known) list of items,
 * preserving the relative order of inactive items while updating and inserting active items.
 */
export function mergeOrderedItems<T>(
    oldItems: T[],
    newItems: T[],
    getId: (item: T) => string,
    toggleActive: (item: T, active: boolean, newItem?: T) => void,
    ): T[] {
  const newIds = new Set(newItems.map(getId));
  const oldItemById = new Map(oldItems.map(item => [getId(item), item]));
  const handledIds = new Set<string>();
  const merged: T[] = [];
  let newIdx = 0;

  for (const oldItem of oldItems) {
    const oldId = getId(oldItem);
    if (handledIds.has(oldId)) {
      continue;
    }
    if (newIds.has(oldId)) {
      while (newIdx < newItems.length) {
        const newItem = newItems[newIdx++];
        const newId = getId(newItem);
        const existingItem = oldItemById.get(newId);
        if (existingItem) {
          toggleActive(existingItem, true, newItem);
          merged.push(existingItem);
          handledIds.add(newId);
        } else {
          merged.push(newItem);
        }
        if (newId === oldId) {
          break;
        }
      }
    } else {
      toggleActive(oldItem, false);
      merged.push(oldItem);
      handledIds.add(oldId);
    }
  }

  while (newIdx < newItems.length) {
    const newItem = newItems[newIdx++];
    const newId = getId(newItem);
    const existingItem = oldItemById.get(newId);
    if (existingItem && !handledIds.has(newId)) {
      toggleActive(existingItem, true, newItem);
      merged.push(existingItem);
      handledIds.add(newId);
    } else if (!handledIds.has(newId)) {
      merged.push(newItem);
    }
  }

  return merged;
}

export class ActionDelegate implements UI.ActionRegistration.ActionDelegate {
  handleAction(_context: UI.Context.Context, actionId: string): boolean {
    switch (actionId) {
      case 'elements.new-style-rule': {
        Host.userMetrics.actionTaken(Host.UserMetrics.Action.NewStyleRuleAdded);
        void ElementsPanel.instance().stylesWidget.createNewRuleInViaInspectorStyleSheet();
        return true;
      }
    }
    return false;
  }
}

let buttonProviderInstance: ButtonProvider;
export class ButtonProvider implements UI.Toolbar.Provider {
  private readonly button: UI.Toolbar.ToolbarButton;
  private constructor() {
    // Toolbar providers hand out toolbar items rather than rendering them, so create the button from the
    // registered action.
    const action = UI.ActionRegistry.ActionRegistry.instance().getAction('elements.new-style-rule');
    this.button = UI.Toolbar.Toolbar.createActionButton(action);
    this.button.setLongClickable(true);

    new UI.UIUtils.LongClickController(this.button.element, this.longClicked.bind(this));
    UI.Context.Context.instance().addFlavorChangeListener(SDK.DOMModel.DOMNode, onNodeChanged.bind(this));
    onNodeChanged.call(this);

    function onNodeChanged(this: ButtonProvider): void {
      let node = UI.Context.Context.instance().flavor(SDK.DOMModel.DOMNode);
      node = node ? node.enclosingElementOrSelf() : null;
      this.button.setEnabled(Boolean(node));
    }
  }

  static instance(opts: {
    forceNew: boolean|null,
  } = {forceNew: null}): ButtonProvider {
    const {forceNew} = opts;
    if (!buttonProviderInstance || forceNew) {
      buttonProviderInstance = new ButtonProvider();
    }

    return buttonProviderInstance;
  }

  private longClicked(event: Event): void {
    ElementsPanel.instance().stylesWidget.onAddButtonLongClick(event);
  }

  item(): UI.Toolbar.ToolbarItem {
    return this.button;
  }
}

// Copyright 2018 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
/* eslint-disable @devtools/no-imperative-dom-api */

import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import type * as Protocol from '../../generated/protocol.js';
import * as Badges from '../../models/badges/badges.js';
import * as Bindings from '../../models/bindings/bindings.js';
import * as Elements from '../../models/elements/elements.js';
import type * as CodeMirror from '../../third_party/codemirror.next/codemirror.next.js';
import * as Tooltips from '../../ui/components/tooltips/tooltips.js';
import {createIcon, type Icon} from '../../ui/kit/kit.js';
import * as ColorPicker from '../../ui/legacy/components/color_picker/color_picker.js';
import * as InlineEditor from '../../ui/legacy/components/inline_editor/inline_editor.js';
import * as UI from '../../ui/legacy/legacy.js';
import {
  Directives,
  html,
  i18nTemplate as litI18nTemplate,
  type LitTemplate,
  nothing,
  render,
  type TemplateResult,
} from '../../ui/lit/lit.js';
import * as SettingsUI from '../../ui/settings/settings.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';

import {
  type ColorMixSwatchInput,
  mixedColor,
  renderColorMixSwatch,
  serializeColorMix,
} from './ColorMixSwatch.js';
import {
  BezierPopoverIcon,
  ColorSwatchPopoverIcon,
  ColorSwatchPopoverIconEvents,
  ShadowEvents,
  ShadowSwatchPopoverHelper,
} from './ColorSwatchPopoverIcon.js';
import * as ElementsComponents from './components/components.js';
import {CSSAngle} from './CSSAngle.js';
import * as CSSAngleUtils from './CSSAngleUtils.js';
import {cssRuleValidatorsMap, type Hint} from './CSSRuleValidator.js';
import {renderCSSShadowSwatch} from './CSSShadowSwatch.js';
import {CSSValueTraceView} from './CSSValueTraceView.js';
import {ElementsPanel} from './ElementsPanel.js';
import {
  BinOpRenderer,
  EditableContent,
  type MatchRenderer,
  Renderer,
  rendererBase,
  type RendererBase,
  RenderingContext,
  StringRenderer,
  type TracingContext,
  URLRenderer,
  ValueEditEvent,
  ValueUpdateTracking,
} from './PropertyRenderer.js';
import {StyleEditorWidget} from './StyleEditorWidget.js';
import type {ActiveAiSuggestionProperty, StylePropertiesSection} from './StylePropertiesSection.js';
import {getCssDeclarationAsJavascriptProperty} from './StylePropertyUtils.js';
import type {StylesContainer} from './StylesContainer.js';
import {CSSPropertyPrompt, REGISTERED_PROPERTY_SECTION_NAME} from './StylesSidebarPane.js';

const {classMap, ifDefined, ref, until} = Directives;
const {ifExpanded} = Tooltips.Tooltip;
const ASTUtils = SDK.CSSPropertyParser.ASTUtils;
const FlexboxEditor = ElementsComponents.StylePropertyEditor.FlexboxEditor;
const GridEditor = ElementsComponents.StylePropertyEditor.GridEditor;
const GridLanesEditor = ElementsComponents.StylePropertyEditor.GridLanesEditor;
const {widget} = UI.Widget;

const UIStrings = {
  /**
   * @description Text in the color swatch popover icon of the Elements panel.
   */
  shiftClickToChangeColorFormat: 'Shift + Click to change color format',
  /**
   * @description Swatch icon element title in the color swatch popover icon of the Elements panel.
   * @example {Shift + Click to change color format.} PH1
   */
  openColorPickerS: 'Open color picker. {PH1}',
  /**
   * @description Context menu item for style property in edit mode.
   */
  togglePropertyAndContinueEditing: 'Toggle property and continue editing',
  /**
   * @description Context menu item for style property in edit mode.
   */
  openInSourcesPanel: 'Open in Sources panel',
  /**
   * @description A context menu item in the Styles tab of the Elements panel to copy CSS declaration.
   */
  copyDeclaration: 'Copy declaration',
  /**
   * @description A context menu item in the Styles tab of the Elements panel to copy CSS property.
   */
  copyProperty: 'Copy property',
  /**
   * @description A context menu item in the Watch expressions sidebar of the Sources panel and Network panel request.
   */
  copyValue: 'Copy value',
  /**
   * @description A context menu item in the Styles tab of the Elements panel to copy CSS rule.
   */
  copyRule: 'Copy rule',
  /**
   * @description A context menu item in the Styles tab of the Elements panel to copy all CSS declarations.
   */
  copyAllDeclarations: 'Copy all declarations',
  /**
   * @description A context menu item in the Styles tab of the Elements panel to view the computed CSS property value.
   */
  viewComputedValue: 'View computed value',
  /**
   * @description Tooltip text for a style property overridden by an animation. The placeholder is a link that opens
   * the Animations panel.
   * @example {Open Animations panel} PH1
   */
  overriddenByAnimation: 'Overridden by animation styles. {PH1}',
  /**
   * @description Link text in the tooltip to open the Animations panel.
   */
  openAnimationsPanel: 'Open Animations panel',
  /**
   * @description Title of the button that opens the flexbox editor in the Styles tab of the Elements panel.
   */
  flexboxEditorButton: 'Open `flexbox` editor',
  /**
   * @description Title of the button that opens the CSS Grid editor in the Styles tab of the Elements panel.
   */
  gridEditorButton: 'Open `grid` editor',
  /**
   * @description Title of the button that opens the CSS Grid Lanes editor in the Styles tab of the Elements panel.
   */
  gridLanesEditorButton: 'Open `grid-lanes` editor',
  /**
   * @description Title of the button that opens the CSS position-area editor in the Styles tab of the Elements panel.
   */
  positionAreaEditorButton: 'Open `position-area` editor',
  /**
   * @description A context menu item in the Styles tab of the Elements panel to copy CSS declaration as JavaScript property.
   */
  copyCssDeclarationAsJs: 'Copy declaration as JS',
  /**
   * @description A context menu item in the Styles tab of the Elements panel to copy all declarations of CSS rule as JavaScript properties.
   */
  copyAllCssDeclarationsAsJs: 'Copy all declarations as JS',
  /**
   * @description Title of the link in the Styles tab of the Elements panel to jump to the Animations panel.
   */
  jumpToAnimationsPanel: 'Jump to Animations panel',
  /**
   * @description Text displayed in a tooltip shown when hovering over a CSS property value references a name that is not
   *             defined and cannot be linked to.
   * @example {--my-linkable-name} PH1
   */
  sIsNotDefined: '{PH1} isn’t defined',
  /**
   * @description Text in the Styles tab of the Elements panel.
   */
  invalidPropertyValue: 'Invalid property value',
  /**
   * @description Text in the Styles tab of the Elements panel.
   */
  unknownPropertyName: 'Unknown property name',
  /**
   * @description Announcement string for invalid properties.
   * @example {Invalid property value} PH1
   * @example {font-size} PH2
   * @example {invalidValue} PH3
   */
  invalidString: '{PH1}, property name: {PH2}, property value: {PH3}',
  /**
   * @description Title in the Styles tab for the icon button for jumping to the anchor node.
   */
  jumpToAnchorNode: 'Jump to anchor node',
  /**
   * @description Title of the button that opens the position-try option menu in the Styles tab of the Elements panel.
   */
  positionTrySwatchButton: 'Force `position-try` option',
  /**
   * @description Label for the default (unforced) option in the position-try menu in the Styles tab of the Elements panel.
   */
  defaultPositionTryOption: 'Default',
  /**
   * @description Label for the base style (no fallback) option in the position-try menu in the Styles tab of the Elements panel.
   */
  basePositionTryOption: 'Base',
} as const;
const str_ = i18n.i18n.registerUIStrings('panels/elements/StylePropertyTreeElement.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
const i18nTemplate = litI18nTemplate.bind(undefined, str_);
const parentMap = new WeakMap<StylesContainer, StylePropertyTreeElement>();

interface StylePropertyTreeElementParams {
  stylesContainer: StylesContainer;
  section: StylePropertiesSection;
  matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles;
  property: SDK.CSSProperty.CSSProperty;
  isShorthand: boolean;
  inherited: boolean;
  overloaded: boolean;
  newProperty: boolean;
  styleTooltipIdFactory?: Tooltips.Tooltip.IdFactory;
}

export interface StylePropertyData {
  property: SDK.CSSProperty.CSSProperty;
  readonly tooltipIdFactory: Tooltips.Tooltip.IdFactory;
  readonly lastCommittedProperty: {readonly name: string, readonly value: string};
  editable(): boolean;
  inherited(): boolean;
  overloaded(): boolean;
  parentShorthand(): StylePropertyData|null;
  matchedStyles(): SDK.CSSMatchedStyles.CSSMatchedStyles;
  stylesContainer(): StylesContainer;
  section(): StylePropertiesSection;
  getComputedStyles(): Map<string, string>|null;
  getComputedStyleExtraFields(): Protocol.CSS.ComputedStyleExtraFields|null;
  renderedPropertyText(): string;
  updateTitle(): void;
  applyStyleText(styleText: string, majorChange: boolean): Promise<void>;
  carryOverCommittedProperty(previous: StylePropertyData): void;
  setSiblingProperty(propertyName: string, value?: string): Promise<void>;
}
const EnvFunctionRendererBase: RendererBase<SDK.CSSPropertyParserMatchers.EnvFunctionMatch> =
    rendererBase(SDK.CSSPropertyParserMatchers.EnvFunctionMatch);
// clang-format off
export class EnvFunctionRenderer extends EnvFunctionRendererBase {
  // clang-format on
  constructor(readonly propertyData: StylePropertyData|null,
              readonly matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles,
              readonly computedStyles: Map<string, string>,
              readonly computedStyleExtraFields: Protocol.CSS.ComputedStyleExtraFields|null) {
    super();
  }
  override render(match: SDK.CSSPropertyParserMatchers.EnvFunctionMatch, context: RenderingContext): LitTemplate {
    const [, fallbackNodes] = ASTUtils.callArgs(match.node);
    if (match.value) {
      const substitution = context.tracing?.substitution();
      if (substitution) {
        if (match.varNameIsValid) {
          return html`${match.value}`;
        }
        return Renderer.render(fallbackNodes, substitution.renderingContext(context), context.callbacks);
      }
    }

    const func = this.propertyData ?
        getTracingTooltip('env', match.node, this.matchedStyles, this.computedStyles, this.computedStyleExtraFields,
                          context, this.propertyData.stylesContainer(), this.propertyData.tooltipIdFactory,
                          this.propertyData.property, this.propertyData.parentShorthand()?.property.name) :
        'env';
    const valueClass = classMap({'inactive-value': !match.varNameIsValid});
    const fallbackClass = classMap({'inactive-value': match.varNameIsValid});
    // clang-format off
    return html`<span>${
      func}(<span class=${valueClass}>${match.varName}</span>${
      fallbackNodes
        ? html`, <span class=${fallbackClass}>${Renderer.render(fallbackNodes, context)}</span>`
        : nothing
    })</span>`;
    // clang-format on
  }
}
const FlexGridRendererBase: RendererBase<SDK.CSSPropertyParserMatchers.FlexGridGridLanesMatch> =
    rendererBase(SDK.CSSPropertyParserMatchers.FlexGridGridLanesMatch);
// clang-format off
export class FlexGridRenderer extends FlexGridRendererBase {
  // clang-format on
  readonly #propertyData: StylePropertyData|null;
  readonly #stylesContainer: StylesContainer;
  constructor(stylesContainer: StylesContainer, propertyData: StylePropertyData|null) {
    super();
    this.#propertyData = propertyData;
    this.#stylesContainer = stylesContainer;
  }

  override render(match: SDK.CSSPropertyParserMatchers.FlexGridGridLanesMatch, context: RenderingContext): LitTemplate {
    const children = Renderer.render(ASTUtils.siblings(ASTUtils.declValue(match.node)), context);
    if (!this.#propertyData?.editable()) {
      return children;
    }
    const key =
        `${this.#propertyData.section().getSectionIdx()}_${this.#propertyData.section().nextEditorTriggerButtonIdx++}`;

    function getEditorClass(layoutType: SDK.CSSPropertyParserMatchers.LayoutType): typeof FlexboxEditor|
        typeof GridEditor|typeof GridLanesEditor {
      switch (layoutType) {
        case SDK.CSSPropertyParserMatchers.LayoutType.FLEX:
          return FlexboxEditor;
        case SDK.CSSPropertyParserMatchers.LayoutType.GRID:
          return GridEditor;
        case SDK.CSSPropertyParserMatchers.LayoutType.GRID_LANES:
          return GridLanesEditor;
      }
    }

    function getButtonTitle(layoutType: SDK.CSSPropertyParserMatchers.LayoutType): string {
      switch (layoutType) {
        case SDK.CSSPropertyParserMatchers.LayoutType.FLEX:
          return i18nString(UIStrings.flexboxEditorButton);
        case SDK.CSSPropertyParserMatchers.LayoutType.GRID:
          return i18nString(UIStrings.gridEditorButton);
        case SDK.CSSPropertyParserMatchers.LayoutType.GRID_LANES:
          return i18nString(UIStrings.gridLanesEditorButton);
      }
    }

    function getSwatchType(layoutType: SDK.CSSPropertyParserMatchers.LayoutType): Host.UserMetrics.SwatchType {
      switch (layoutType) {
        case SDK.CSSPropertyParserMatchers.LayoutType.FLEX:
          return Host.UserMetrics.SwatchType.FLEX;
        case SDK.CSSPropertyParserMatchers.LayoutType.GRID:
          return Host.UserMetrics.SwatchType.GRID;
        case SDK.CSSPropertyParserMatchers.LayoutType.GRID_LANES:
          return Host.UserMetrics.SwatchType.GRID_LANES;
      }
    }

    const button = StyleEditorWidget.createTriggerButton(
        this.#stylesContainer, this.#propertyData.section(), getEditorClass(match.layoutType),
        getButtonTitle(match.layoutType), key, match.layoutType, () => {
          Host.userMetrics.swatchActivated(getSwatchType(match.layoutType));
        });
    return html`${children}${button}`;
  }
}

const CSSWideKeywordRendererBase: RendererBase<SDK.CSSPropertyParserMatchers.CSSWideKeywordMatch> =
    rendererBase(SDK.CSSPropertyParserMatchers.CSSWideKeywordMatch);
// clang-format off
export class CSSWideKeywordRenderer extends CSSWideKeywordRendererBase {
  // clang-format on
  readonly #propertyData: StylePropertyData|null;
  readonly #stylesContainer: StylesContainer;
  constructor(stylesContainer: StylesContainer, propertyData: StylePropertyData|null) {
    super();
    this.#propertyData = propertyData;
    this.#stylesContainer = stylesContainer;
  }

  override render(match: SDK.CSSPropertyParserMatchers.CSSWideKeywordMatch, context: RenderingContext): LitTemplate {
    const resolvedProperty = match.resolveProperty();
    if (!resolvedProperty) {
      return html`${match.text}`;
    }

    const swatch = ElementsComponents.LinkSwatch.renderLinkSwatch({
      text: match.text,
      title: resolvedProperty ? undefined : i18nString(UIStrings.sIsNotDefined, {PH1: match.text}),
      isDefined: Boolean(resolvedProperty),
      onLinkActivate: () => resolvedProperty && this.#stylesContainer.jumpToDeclaration(resolvedProperty),
      jslogContext: 'css-wide-keyword-link',
    });

    if (SDK.CSSMetadata.cssMetadata().isColorAwareProperty(resolvedProperty.name)) {
      return renderResolvedColorSwatch(context.matchedResult.getComputedText(match.node), this.#stylesContainer,
                                       this.#propertyData, match, context, swatch);
    }

    return swatch;
  }
}

export function handleVarDefinitionActivate(variable: string|SDK.CSSMatchedStyles.CSSValueSource,
                                            stylesContainer: StylesContainer): void {
  Host.userMetrics.actionTaken(Host.UserMetrics.Action.CustomPropertyLinkClicked);
  Host.userMetrics.swatchActivated(Host.UserMetrics.SwatchType.VAR_LINK);

  if (typeof variable === 'string') {
    stylesContainer.jumpToProperty(variable) ||
        stylesContainer.jumpToProperty('initial-value', variable, REGISTERED_PROPERTY_SECTION_NAME);
  } else if (variable.declaration instanceof SDK.CSSProperty.CSSProperty) {
    stylesContainer.revealProperty(variable.declaration);
  } else if (variable.declaration instanceof SDK.CSSMatchedStyles.CSSRegisteredProperty) {
    stylesContainer.jumpToProperty('initial-value', variable.name, REGISTERED_PROPERTY_SECTION_NAME);
  }
}

const VariableRendererBase: RendererBase<SDK.CSSPropertyParserMatchers.VariableMatch> =
    rendererBase(SDK.CSSPropertyParserMatchers.VariableMatch);
// clang-format off
export class VariableRenderer extends VariableRendererBase {
  // clang-format on
  readonly #stylesContainer: StylesContainer;
  readonly #propertyData: StylePropertyData|null;
  readonly #matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles;
  readonly #computedStyles: Map<string, string>;
  readonly #computedStyleExtraFields: Protocol.CSS.ComputedStyleExtraFields|null;
  constructor(stylesContainer: StylesContainer, propertyData: StylePropertyData|null,
              matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles, computedStyles: Map<string, string>,
              computedStyleExtraFields: Protocol.CSS.ComputedStyleExtraFields|null) {
    super();
    this.#propertyData = propertyData;
    this.#stylesContainer = stylesContainer;
    this.#matchedStyles = matchedStyles;
    this.#computedStyles = computedStyles;
    this.#computedStyleExtraFields = computedStyleExtraFields;
  }

  override render(match: SDK.CSSPropertyParserMatchers.VariableMatch, context: RenderingContext): LitTemplate {
    if (this.#propertyData?.property.ownerStyle.parentRule instanceof SDK.CSSRule.CSSFunctionRule) {
      return Renderer.render(ASTUtils.children(match.node), context);
    }

    const {declaration, value: variableValue} = match.resolveVariable() ?? {};
    const fromFallback = variableValue === undefined;
    const computedValue = variableValue ?? match.fallbackValue();
    const onLinkActivate = (name: string): void =>
        handleVarDefinitionActivate(declaration ?? name, this.#stylesContainer);

    const substitution = context.tracing?.substitution({match, context});
    if (substitution) {
      if (declaration?.declaration) {
        const nodes = Renderer.renderValueNodes(
            {name: declaration.name, value: declaration.value ?? ''},
            substitution.cachedParsedValue(declaration.declaration, this.#matchedStyles, this.#computedStyles),
            getPropertyRenderers(declaration.name, declaration.style, this.#stylesContainer, this.#matchedStyles, null,
                                 this.#computedStyles, this.#computedStyleExtraFields),
            substitution, undefined, undefined, context.callbacks);
        return nodes;
      }
      if (!declaration && match.fallback) {
        return Renderer.render(match.fallback, substitution.renderingContext(context), context.callbacks);
      }
    }

    let colorSwatch: InlineEditor.ColorSwatch.ColorSwatch|null = null;
    const onColor = fromFallback ? (newColor: Common.Color.Color|string|null) : void => {
      // A fallback that only has text, i.e. a color-mix(), does not change the color of this swatch.
      if (colorSwatch && newColor && typeof newColor !== 'string') {
        colorSwatch.setColor(newColor);
      }
    }: undefined;
    const renderedFallback = match.fallback ? Renderer.render(match.fallback, context, {onColor}) : undefined;

    const varCall = this.#propertyData ?
        getTracingTooltip('var', match.node, this.#matchedStyles, this.#computedStyles, this.#computedStyleExtraFields,
                          context, this.#stylesContainer, this.#propertyData.tooltipIdFactory,
                          this.#propertyData.property, this.#propertyData.parentShorthand()?.property.name) :
        undefined;
    const tooltipId = getTooltipId(this.#propertyData, 'custom-property-var');
    // clang-format off
    const varSwatch = html`<span
        data-title=${computedValue || ''}
        jslog=${VisualLogging.link('css-variable').track({click: true, hover: true})}>${
          varCall ?? 'var'}(${ElementsComponents.LinkSwatch.renderLinkSwatch({
            classes: 'css-var-link',
            tooltipId,
            text: match.name,
            isDefined: computedValue !== null && !fromFallback,
            onLinkActivate,
          })}${
          renderedFallback ? html`, ${renderedFallback}` : nothing})</span>${
        tooltipId ? html`<devtools-tooltip
            id=${tooltipId}
            variant=rich
            jslogContext=elements.css-var>${widget(ElementsComponents.CSSVariableValueView.CSSVariableValueView, {
              variableName: match.name,
              value: variableValue ?? undefined,
              details: this.#stylesContainer.getRegisteredPropertyDetails(this.#matchedStyles, match.name),
            })}</devtools-tooltip>` : nothing}`;
    // clang-format on

    return renderResolvedColorSwatch(computedValue, this.#stylesContainer, this.#propertyData, match, context,
                                     varSwatch, swatch => {
                                       colorSwatch = swatch;
                                     });
  }
}

const VariableNameRendererBase: RendererBase<SDK.CSSPropertyParserMatchers.VariableNameMatch> =
    rendererBase(SDK.CSSPropertyParserMatchers.VariableNameMatch);
// clang-format off
export class VariableNameRenderer extends VariableNameRendererBase {
  // clang-format on
  readonly #stylesContainer: StylesContainer;
  readonly #propertyData: StylePropertyData|null;
  readonly #matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles;
  constructor(stylesContainer: StylesContainer, propertyData: StylePropertyData|null,
              matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles) {
    super();
    this.#propertyData = propertyData;
    this.#stylesContainer = stylesContainer;
    this.#matchedStyles = matchedStyles;
  }

  override render(match: SDK.CSSPropertyParserMatchers.VariableNameMatch, _context: RenderingContext): LitTemplate {
    if (this.#propertyData?.property.ownerStyle.parentRule instanceof SDK.CSSRule.CSSFunctionRule) {
      return html`${match.text}`;
    }

    const {declaration, value: variableValue} = match.resolveVariable() ?? {};
    const isDefined = variableValue !== undefined;
    const onLinkActivate = (name: string): void =>
        handleVarDefinitionActivate(declaration ?? name, this.#stylesContainer);

    const tooltipId = getTooltipId(this.#propertyData, 'custom-property-var');
    // clang-format off
    return html`${ElementsComponents.LinkSwatch.renderLinkSwatch({
        classes: 'css-var-link',
        tooltipId,
        text: match.text,
        isDefined,
        onLinkActivate,
      })}${tooltipId ? html`<devtools-tooltip
        id=${tooltipId}
        variant=rich
        jslogContext=elements.css-var>${widget(ElementsComponents.CSSVariableValueView.CSSVariableValueView, {
          variableName: match.text,
          value: variableValue ?? undefined,
          details: this.#stylesContainer.getRegisteredPropertyDetails(this.#matchedStyles, match.text),
        })}</devtools-tooltip>` : nothing}`;
    // clang-format on
  }
}

const AttributeRendererBase: RendererBase<SDK.CSSPropertyParserMatchers.AttributeMatch> =
    rendererBase(SDK.CSSPropertyParserMatchers.AttributeMatch);
// clang-format off
export class AttributeRenderer extends AttributeRendererBase {
  // clang-format on
  readonly #stylesContainer: StylesContainer;
  readonly #propertyData: StylePropertyData|null;
  readonly #matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles;
  readonly #computedStyles: Map<string, string>;
  readonly #computedStyleExtraFields: Protocol.CSS.ComputedStyleExtraFields|null;
  constructor(stylesContainer: StylesContainer, propertyData: StylePropertyData|null,
              matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles, computedStyles: Map<string, string>,
              computedStyleExtraFields: Protocol.CSS.ComputedStyleExtraFields|null) {
    super();
    this.#propertyData = propertyData;
    this.#stylesContainer = stylesContainer;
    this.#matchedStyles = matchedStyles;
    this.#computedStyles = computedStyles;
    this.#computedStyleExtraFields = computedStyleExtraFields;
  }

  override render(match: SDK.CSSPropertyParserMatchers.AttributeMatch, context: RenderingContext): LitTemplate {
    if (this.#propertyData?.property.ownerStyle.parentRule instanceof SDK.CSSRule.CSSFunctionRule) {
      return Renderer.render(ASTUtils.children(match.node), context);
    }

    const rawValue = match.rawAttributeValue();
    const attributeValue = match.resolveAttributeValue();
    const fromFallback = attributeValue === null;
    const attributeMissing = rawValue === null;
    const typeError = fromFallback && !attributeMissing;
    const attributeClass = attributeMissing ? 'inactive' : '';
    const typeClass = typeError ? 'inactive' : '';
    const fallbackClass = fromFallback ? '' : 'inactive';
    const computedValue = attributeValue ?? match.fallbackValue();

    const substitution = context.tracing?.substitution({match, context});
    if (substitution) {
      // TODO(b/441945435): If we combine these conditions, we can, when no fallback is
      // specified but the type check fails, render a series of substitutions
      // which may help debug why the type check failed. However, we can't
      // distinguish ordinary type mismatch from cycles, and we need a way
      // to handle cycles. And we may want UI for showing the substitutions
      // anyway, even when a fallback is specified.
      if (fromFallback) {
        if (match.fallback) {
          return Renderer.render(match.fallback, substitution.renderingContext(context), context.callbacks);
        }
      } else if (match.substitutionText !== null) {
        const matching = SDK.CSSPropertyParser.matchDeclaration(
            '--property', match.substitutionText,
            this.#matchedStyles.propertyMatchers(match.style, this.#computedStyles));
        return Renderer.renderValueNodes(
            {name: '--property', value: match.substitutionText}, matching,
            getPropertyRenderers('--property', match.style, this.#stylesContainer, this.#matchedStyles, null,
                                 this.#computedStyles, this.#computedStyleExtraFields),
            substitution, undefined, undefined, context.callbacks);
      }
    }

    let colorSwatch: InlineEditor.ColorSwatch.ColorSwatch|null = null;
    const onColor = fromFallback ? (newColor: Common.Color.Color|string|null) : void => {
      // A fallback that only has text, i.e. a color-mix(), does not change the color of this swatch.
      if (colorSwatch && newColor && typeof newColor !== 'string') {
        colorSwatch.setColor(newColor);
      }
    }: undefined;
    const renderedFallback = match.fallback ? Renderer.render(match.fallback, context, {onColor}) : undefined;

    const attrCall = this.#propertyData ?
        getTracingTooltip('attr', match.node, this.#matchedStyles, this.#computedStyles, this.#computedStyleExtraFields,
                          context, this.#stylesContainer, this.#propertyData.tooltipIdFactory,
                          this.#propertyData.property, this.#propertyData.parentShorthand()?.property.name) :
        undefined;
    const tooltipId = attributeMissing ? undefined : getTooltipId(this.#propertyData, 'custom-attribute');
    // clang-format off
    const varSwatch = html`<span
        data-title=${computedValue || ''}
        jslog=${VisualLogging.link('css-variable').track({click: true, hover: true})}
        >${attrCall ?? 'attr'}(${ElementsComponents.LinkSwatch.renderLinkSwatch({
          classes: attributeClass,
          tooltipId,
          text: match.name,
          isDefined: true,
          onLinkActivate: () => this.#handleAttributeActivate(this.#matchedStyles.originatingNodeForStyle(match.style), match.name),
        })}${tooltipId ? html`<devtools-tooltip
          id=${tooltipId}
          variant=rich
          jslogContext=elements.css-var
        >${JSON.stringify(rawValue)}</devtools-tooltip>` : nothing}${
          match.type ? html` <span class=${typeClass}>${match.type}</span>` : nothing
        }${renderedFallback ? html`, <span class=${fallbackClass}>${renderedFallback}</span>` : nothing
        })</span>`;
    // clang-format on

    return renderResolvedColorSwatch(computedValue, this.#stylesContainer, this.#propertyData, match, context,
                                     varSwatch, swatch => {
                                       colorSwatch = swatch;
                                     });
  }

  #handleAttributeActivate(node: SDK.DOMModel.DOMNode|null, attribute: string): void {
    if (!node) {
      return;
    }
    Host.userMetrics.actionTaken(Host.UserMetrics.Action.AttributeLinkClicked);
    Host.userMetrics.swatchActivated(Host.UserMetrics.SwatchType.ATTR_LINK);
    ElementsPanel.instance().highlightNodeAttribute(node, attribute);
  }
}

const RelativeColorChannelRendererBase: RendererBase<SDK.CSSPropertyParserMatchers.RelativeColorChannelMatch> =
    rendererBase(SDK.CSSPropertyParserMatchers.RelativeColorChannelMatch);
// clang-format off
export class RelativeColorChannelRenderer extends RelativeColorChannelRendererBase {
  // clang-format on
  readonly #propertyData: StylePropertyData|null;
  constructor(propertyData: StylePropertyData|null) {
    super();
    this.#propertyData = propertyData;
  }
  override render(match: SDK.CSSPropertyParserMatchers.RelativeColorChannelMatch,
                  context: RenderingContext): LitTemplate {
    const color = context.findParent(match.node, SDK.CSSPropertyParserMatchers.ColorMatch);
    if (!color?.relativeColor) {
      return html`${match.text}`;
    }

    const value = match.getColorChannelValue(color.relativeColor);

    if (value === null) {
      return html`${match.text}`;
    }

    const evaluation = context.tracing?.applyEvaluation([], () => ({template: html`${value.toFixed(3)}`}));
    if (evaluation) {
      return evaluation;
    }

    const tooltipId = getTooltipId(this.#propertyData, 'relative-color-channel');
    if (!tooltipId) {
      return html`<span>${match.text}</span>`;
    }
    return html`<span aria-details=${tooltipId}>${match.text}</span><devtools-tooltip
        id=${tooltipId}
        variant=rich
        jslogContext=elements.relative-color-channel>${value.toFixed(3)}</devtools-tooltip>`;
  }
}

const DYNAMIC_COLOR_FUNCTION_REGEX =
    /^(?:rgba?|hsla?|hwba?|lab|lch|oklab|oklch|color|color-mix|light-dark|contrast-color|if|--[^\s(]+)\(/i;

function renderResolvedColorSwatch(
    computedValue: string|null|undefined, stylesContainer: StylesContainer, propertyData: StylePropertyData|null,
    match: SDK.CSSPropertyParser.Match, context: RenderingContext, content: LitTemplate,
    onColorSwatch?: (swatch: InlineEditor.ColorSwatch.ColorSwatch) => void): LitTemplate {
  if (!computedValue) {
    return content;
  }
  const color = Common.Color.parse(computedValue);
  if (color) {
    const colorSwatch = new ColorRenderer(stylesContainer, propertyData).renderColorSwatch(color, match, context);
    onColorSwatch?.(colorSwatch);
    return propertyData?.editable() ?
        html`<devtools-widget ${widget(EditableContent)}>${colorSwatch}${content}</devtools-widget>` :
        html`${colorSwatch}${content}`;
  }
  const propertyName = context.matchedResult.ast.propertyName ?? propertyData?.property.name;
  const nodeId = stylesContainer.node()?.id;
  if (!propertyName || nodeId === undefined || !SDK.CSSMetadata.cssMetadata().isColorAwareProperty(propertyName) ||
      !DYNAMIC_COLOR_FUNCTION_REGEX.test(computedValue.trimStart())) {
    return content;
  }
  const resolvedSwatch = async(): Promise<InlineEditor.ColorSwatch.ColorSwatch|typeof nothing> => {
    const targetPropertyName = context.tracing?.propertyName ?? propertyName;
    const resolvedValue = SDK.CSSMetadata.cssMetadata().isCustomProperty(targetPropertyName) ?
        (await stylesContainer.cssModel()?.resolveValues(undefined, nodeId, computedValue))?.[0] :
        (await resolveValues(stylesContainer, propertyName, match, context, computedValue))?.[0];
    if (context.signal?.aborted || !resolvedValue) {
      return nothing;
    }
    const resolvedColor = Common.Color.parse(resolvedValue);
    if (!resolvedColor) {
      return nothing;
    }
    const colorSwatch =
        new ColorRenderer(stylesContainer, propertyData).renderColorSwatch(resolvedColor, match, context);
    onColorSwatch?.(colorSwatch);
    return colorSwatch;
  };
  const colorSwatch = until(resolvedSwatch(), nothing);
  return propertyData?.editable() ?
      html`<devtools-widget ${widget(EditableContent)}>${colorSwatch}${content}</devtools-widget>` :
      html`${colorSwatch}${content}`;
}

function colorToText(color: Common.Color.Color|string): string {
  return typeof color === 'string' ? color : (color.getAuthoredText() ?? color.asString());
}
const ColorRendererBase: RendererBase<SDK.CSSPropertyParserMatchers.ColorMatch> =
    rendererBase(SDK.CSSPropertyParserMatchers.ColorMatch);
// clang-format off
export class ColorRenderer extends ColorRendererBase {
  // clang-format on
  readonly #propertyData: StylePropertyData|null;
  readonly #stylesContainer: StylesContainer;
  constructor(stylesContainer: StylesContainer, propertyData: StylePropertyData|null) {
    super();
    this.#propertyData = propertyData;
    this.#stylesContainer = stylesContainer;
  }

  #getValueChild(match: SDK.CSSPropertyParserMatchers.ColorMatch, context: RenderingContext,
                 onAngle?: (angle: CSSAngleUtils.Angle) => void): {
    valueChild: LitTemplate,
    childTracingContexts?: TracingContext[],
  } {
    if (match.node.name !== 'CallExpression') {
      return {valueChild: html`<span>${match.text}</span>`};
    }

    const func = context.matchedResult.ast.text(match.node.getChild('Callee'));
    const args = ASTUtils.siblings(match.node.getChild('ArgList'));

    const childTracingContexts = context.tracing?.evaluation([args], {match, context}) ?? undefined;
    const renderingContext = childTracingContexts?.at(0)?.renderingContext(context) ?? context;
    const nodes = Renderer.render(args, renderingContext, {onAngle});
    const valueChild = html`<span>${
        this.#propertyData ?
            getTracingTooltip(func, match.node, this.#propertyData.matchedStyles(),
                              this.#propertyData.getComputedStyles() ?? new Map(),
                              this.#propertyData.getComputedStyleExtraFields(), renderingContext, this.#stylesContainer,
                              this.#propertyData.tooltipIdFactory, this.#propertyData.property,
                              this.#propertyData.parentShorthand()?.property.name) :
            func}${nodes}</span>`;

    return {valueChild, childTracingContexts};
  }

  override render(match: SDK.CSSPropertyParserMatchers.ColorMatch, context: RenderingContext): LitTemplate {
    let colorSwatch: InlineEditor.ColorSwatch.ColorSwatch|null = null;
    // For hsl/hwb colors, hook up the angle swatch for the hue.
    const onAngle = match.node.name === 'CallExpression' &&
            context.ast.text(match.node.getChild('Callee')).match(/^(hsla?|hwba?)/) ?
        (angle: CSSAngleUtils.Angle) :
        void => {
          const hue = Common.Color.parseHueNumeric(`${angle.value}${angle.unit}`);
          const color = colorSwatch?.color;
          // A hue of 0 is a hue as well.
          if (hue === null || !colorSwatch || !color) {
            return;
          }
          if (color.is(Common.Color.Format.HSL) || color.is(Common.Color.Format.HSLA)) {
            colorSwatch.setColor(new Common.Color.HSL(hue, color.s, color.l, color.alpha));
          } else if (color.is(Common.Color.Format.HWB) || color.is(Common.Color.Format.HWBA)) {
            colorSwatch.setColor(new Common.Color.HWB(hue, color.w, color.b, color.alpha));
          }
        }: undefined;
    const {valueChild, childTracingContexts} = this.#getValueChild(match, context, onAngle);
    let colorText = context.matchedResult.getComputedText(match.node);

    if (match.relativeColor) {
      const fakeSpan = document.body.appendChild(document.createElement('span'));
      fakeSpan.style.backgroundColor = colorText;
      colorText = window.getComputedStyle(fakeSpan).backgroundColor?.toString() || colorText;
      fakeSpan.remove();
    }

    // Now try render a color swatch if the result is parsable.
    const color = Common.Color.parse(colorText);
    if (!color) {
      if (match.node.name === 'CallExpression') {
        return Renderer.render(ASTUtils.children(match.node), context);
      }
      return html`${colorText}`;
    }

    if (match.node.name === 'CallExpression' && childTracingContexts) {
      const evaluation = context.tracing?.applyEvaluation(childTracingContexts, () => {
        const displayColor = color.as(((color.alpha ?? 1) !== 1) ? Common.Color.Format.HEXA : Common.Color.Format.HEX);
        const swatch =
            new ColorRenderer(this.#stylesContainer, null)
                .renderColorSwatch(displayColor.isGamutClipped() ? color : (displayColor.nickname() ?? displayColor),
                                   match, context);
        return {template: html`${swatch}<span>${displayColor.asString()}</span>`};
      });
      if (evaluation) {
        return evaluation;
      }
    }

    colorSwatch = this.renderColorSwatch(color, match, context);
    return this.#propertyData?.editable() ?
        html`<devtools-widget ${widget(EditableContent)}>${colorSwatch}${valueChild}</devtools-widget>` :
        html`${colorSwatch}${valueChild}`;
  }

  // Renders a swatch for `color`. When the user changes the color through the swatch, a `ValueEditEvent` is dispatched
  // to update the enclosing `EditableContent`, and the new text is recorded as the edit of `match`.
  renderColorSwatch(color: Common.Color.Color|undefined, match: SDK.CSSPropertyParser.Match,
                    context: RenderingContext): InlineEditor.ColorSwatch.ColorSwatch {
    const editable = this.#propertyData?.editable();
    const shiftClickMessage = i18nString(UIStrings.shiftClickToChangeColorFormat);
    const tooltip = editable ? i18nString(UIStrings.openColorPickerS, {PH1: shiftClickMessage}) : '';

    const swatch = new InlineEditor.ColorSwatch.ColorSwatch(tooltip);
    swatch.setReadonly(!editable);
    if (color) {
      swatch.renderColor(color);
    }

    if (this.#propertyData?.editable()) {
      swatch.slot = 'icon';
      const propertyData = this.#propertyData;
      const onColorChanged = (): void => {
        void propertyData.applyStyleText(propertyData.renderedPropertyText(), false);
      };

      const onColorFormatChanged = (e: InlineEditor.ColorSwatch.ColorFormatChangedEvent): void => {
        const text = e.data.color.getAuthoredText() ?? e.data.color.asString();
        swatch.dispatchEvent(new ValueEditEvent(text));
        context.recordEdit(match, text);
        void propertyData.applyStyleText(propertyData.renderedPropertyText(), false);
      };

      swatch.addEventListener(InlineEditor.ColorSwatch.ClickEvent.eventName, () => {
        Host.userMetrics.swatchActivated(Host.UserMetrics.SwatchType.COLOR);
      });
      swatch.addEventListener(InlineEditor.ColorSwatch.ColorChangedEvent.eventName, onColorChanged);
      swatch.addEventListener(InlineEditor.ColorSwatch.ColorFormatChangedEvent.eventName, onColorFormatChanged);

      const swatchIcon =
          new ColorSwatchPopoverIcon(propertyData, propertyData.stylesContainer().swatchPopoverHelper(), swatch);
      swatchIcon.addEventListener(ColorSwatchPopoverIconEvents.COLOR_CHANGED, ev => {
        const text = ev.data.getAuthoredText() ?? ev.data.asString();
        swatch.dispatchEvent(new ValueEditEvent(text));
        context.recordEdit(match, text);
        swatch.setColor(ev.data);
      });
      if (propertyData.property.name === 'color') {
        void this.#addColorContrastInfo(swatchIcon);
      }
    }

    const {onColor} = context.callbacks;
    if (onColor) {
      onColor(color ?? null, match);
      swatch.addEventListener(InlineEditor.ColorSwatch.ColorChangedEvent.eventName,
                              ev => onColor(ev.data.color, match));
    }
    return swatch;
  }

  async #addColorContrastInfo(swatchIcon: ColorSwatchPopoverIcon): Promise<void> {
    const cssModel = this.#stylesContainer.cssModel();
    const node = this.#stylesContainer.node();
    if (!cssModel || typeof node?.id === 'undefined') {
      return;
    }
    const contrastInfo = new ColorPicker.ContrastInfo.ContrastInfo(await cssModel.getBackgroundColors(node.id));
    swatchIcon.setContrastInfo(contrastInfo);
  }
}

const LightDarkColorRendererBase: RendererBase<SDK.CSSPropertyParserMatchers.LightDarkColorMatch> =
    rendererBase(SDK.CSSPropertyParserMatchers.LightDarkColorMatch);
// clang-format off
export class LightDarkColorRenderer extends LightDarkColorRendererBase {
  // clang-format on
  readonly #propertyData: StylePropertyData|null;
  readonly #stylesContainer: StylesContainer;
  readonly #matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles;
  constructor(stylesContainer: StylesContainer, matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles,
              propertyData: StylePropertyData|null) {
    super();
    this.#propertyData = propertyData;
    this.#stylesContainer = stylesContainer;
    this.#matchedStyles = matchedStyles;
  }

  #renderContent(match: SDK.CSSPropertyParserMatchers.LightDarkColorMatch, light: LitTemplate, dark: LitTemplate,
                 activeColor?: CodeMirror.SyntaxNode[]): LitTemplate {
    const lightClasses = classMap({'inactive-value': activeColor === match.dark});
    const darkClasses = classMap({'inactive-value': activeColor === match.light});
    return html`<span>light-dark(<span class=${lightClasses}>${light}</span>, <span class=${darkClasses}>${
        dark}</span>)</span>`;
  }

  override render(match: SDK.CSSPropertyParserMatchers.LightDarkColorMatch, context: RenderingContext): LitTemplate {
    let colorSwatch: InlineEditor.ColorSwatch.ColorSwatch|null = null;
    let activeColor: CodeMirror.SyntaxNode[]|null = null;
    const onBranchColor = (branch: CodeMirror.SyntaxNode[]) => (newColor: Common.Color.Color|string|null): void => {
      // A branch that only has text, i.e. a color-mix(), does not change the color of this swatch.
      if (colorSwatch && activeColor === branch && newColor && typeof newColor !== 'string') {
        colorSwatch.setColor(newColor);
      }
    };
    const light = Renderer.render(match.light, context, {onColor: onBranchColor(match.light)});
    const dark = Renderer.render(match.dark, context, {onColor: onBranchColor(match.dark)});
    const content = this.#renderContent(match, light, dark);

    if (context.matchedResult.hasUnresolvedSubstitutions(match.node)) {
      return content;
    }

    const color = Common.Color.parse(
        context.matchedResult.getComputedTextRange(match.light[0], match.light[match.light.length - 1]));
    if (!color) {
      return content;
    }

    // Pass an undefined color here to insert a placeholder swatch that will be filled in from the async
    // applyColorScheme below.
    colorSwatch =
        new ColorRenderer(this.#stylesContainer, this.#propertyData).renderColorSwatch(undefined, match, context);
    const styledContent = until(this.applyColorScheme(match, context, colorSwatch, light, dark, active => {
      activeColor = active;
    }), content);

    return this.#propertyData?.editable() ?
        html`<devtools-widget ${widget(EditableContent)}>${colorSwatch}${styledContent}</devtools-widget>` :
        html`${colorSwatch}${styledContent}`;
  }

  async applyColorScheme(match: SDK.CSSPropertyParserMatchers.LightDarkColorMatch, context: RenderingContext,
                         colorSwatch: InlineEditor.ColorSwatch.ColorSwatch, light: LitTemplate, dark: LitTemplate,
                         onActiveColor: (activeColor: CodeMirror.SyntaxNode[]) => void): Promise<LitTemplate> {
    const activeColor = await this.#activeColor(match);
    if (context.signal?.aborted || !activeColor) {
      return this.#renderContent(match, light, dark);
    }

    onActiveColor(activeColor);
    const colorText = context.matchedResult.getComputedTextRange(activeColor[0], activeColor[activeColor.length - 1]);
    const color = colorText && Common.Color.parse(colorText);
    if (color) {
      colorSwatch.renderColor(color);
    }
    return this.#renderContent(match, light, dark, activeColor);
  }

  // Returns the syntax node group corresponding the active color scheme:
  // If the element has color-scheme set to light or dark, return the respective group.
  // If the element has color-scheme set to both light and dark, we check the prefers-color-scheme media query.
  async #activeColor(match: SDK.CSSPropertyParserMatchers.LightDarkColorMatch):
      Promise<CodeMirror.SyntaxNode[]|undefined> {
    const activeColorSchemes = this.#matchedStyles.resolveProperty('color-scheme', match.style)
                                   ?.parseValue(this.#matchedStyles, new Map())
                                   ?.getComputedPropertyValueText()
                                   .split(' ') ??
        [];
    const hasLight = activeColorSchemes.includes(SDK.CSSModel.ColorScheme.LIGHT);
    const hasDark = activeColorSchemes.includes(SDK.CSSModel.ColorScheme.DARK);

    if (!hasDark && !hasLight) {
      return match.light;
    }
    if (!hasLight) {
      return match.dark;
    }
    if (!hasDark) {
      return match.light;
    }

    switch (await this.#stylesContainer.cssModel()?.colorScheme()) {
      case SDK.CSSModel.ColorScheme.DARK:
        return match.dark;
      case SDK.CSSModel.ColorScheme.LIGHT:
        return match.light;
      default:
        return undefined;
    }
  }
}

const COLOR_MIX_VIEW = (input: ColorMixSwatchInput, _output: undefined, target: HTMLElement): void => {
  render(renderColorMixSwatch(input), target);
};

const ColorMixRendererBase: RendererBase<SDK.CSSPropertyParserMatchers.ColorMixMatch> =
    rendererBase(SDK.CSSPropertyParserMatchers.ColorMixMatch);
// clang-format off
export class ColorMixRenderer extends ColorMixRendererBase {
  // clang-format on
  readonly #stylesContainer: StylesContainer;
  readonly #matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles;
  readonly #computedStyles: Map<string, string>;
  readonly #computedStyleExtraFields: Protocol.CSS.ComputedStyleExtraFields|null;
  readonly #propertyData: StylePropertyData|null;

  constructor(stylesContainer: StylesContainer, matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles,
              computedStyles: Map<string, string>, computedStyleExtraFields: Protocol.CSS.ComputedStyleExtraFields|null,
              propertyData: StylePropertyData|null) {
    super();
    this.#stylesContainer = stylesContainer;
    this.#matchedStyles = matchedStyles;
    this.#computedStyles = computedStyles;
    this.#computedStyleExtraFields = computedStyleExtraFields;
    this.#propertyData = propertyData;
  }

  override render(match: SDK.CSSPropertyParserMatchers.ColorMixMatch, context: RenderingContext): LitTemplate {
    const childTracingContexts =
        context.tracing?.evaluation(match.space.length ? [...match.items, match.space] : match.items, {match, context});
    const spaceRenderingContext = childTracingContexts?.at(match.items.length)?.renderingContext(context) ?? context;

    const colors = match.items.map(() => '');
    const origins = match.items.map(() => new Set<SDK.CSSPropertyParser.Match>());
    let swatchContainer: HTMLElement|undefined;
    let space = '';
    let itemTexts: string[] = [];
    const tooltipId = context.tracing ? undefined : getTooltipId(this.#propertyData, 'color-mix') ?? undefined;
    const items = match.items.map(
        (item, i) => Renderer.render(item, childTracingContexts?.at(i)?.renderingContext(context) ?? context, {
          onColor: (color, origin) => {
            origins[i].add(origin);
            const nextColor = color ? colorToText(color) : '';
            if (swatchContainer && nextColor && colors[i] !== nextColor) {
              if (colors[i]) {
                itemTexts[i] = itemTexts[i].replace(colors[i], nextColor);
              }
              colors[i] = nextColor;
              const updatedText = serializeColorMix(space, itemTexts);
              COLOR_MIX_VIEW({colorMixText: updatedText, colors, tooltipId}, undefined, swatchContainer);
              context.callbacks.onColor?.(updatedText, match);
              return;
            }
            colors[i] = nextColor;
          },
        }));
    const contentChild = html`<span>${
        this.#propertyData ?
            getTracingTooltip('color-mix', match.node, this.#matchedStyles, this.#computedStyles,
                              this.#computedStyleExtraFields, context, this.#stylesContainer,
                              this.#propertyData.tooltipIdFactory, this.#propertyData.property,
                              this.#propertyData.parentShorthand()?.property.name) :
            'color-mix'}(${match.space.length ? html`${Renderer.render(match.space, spaceRenderingContext)}, ` : ''}${
        items.map((item, i) => html`${i > 0 ? ', ' : ''}${item}`)})</span>`;

    // Each argument needs exactly one color, which its renderer reported during the render above.
    if (context.matchedResult.hasUnresolvedSubstitutions(match.node) ||
        origins.some(itemOrigins => itemOrigins.size !== 1)) {
      return contentChild;
    }

    space = match.space.map(space => context.matchedResult.getComputedText(space)).join(' ');
    itemTexts = match.items.map(item => item.map(node => context.matchedResult.getComputedText(node)).join(' '));
    const colorMixText = serializeColorMix(space, itemTexts);

    const nodeId = this.#stylesContainer.node()?.id;
    if (nodeId !== undefined && childTracingContexts) {
      const evaluation = context.tracing?.applyEvaluation(childTracingContexts, () => {
        const initialColor = Common.Color.parse('#000') as Common.Color.Color;
        const swatch = new ColorRenderer(this.#stylesContainer, null).renderColorSwatch(initialColor, match, context);
        const asyncEvalCallback = async(): Promise<LitTemplate|null> => {
          const results = await this.#stylesContainer.cssModel()?.resolveValues(undefined, nodeId, colorMixText);
          if (context.signal?.aborted) {
            return null;
          }
          if (results) {
            const color = Common.Color.parse(results[0]);
            if (color) {
              const formattedColor = color.as(Common.Color.Format.HEXA);
              swatch.setColor(formattedColor);
              return html`${swatch}<span>${formattedColor.asString()}</span>`;
            }
          }
          return null;
        };
        return {
          template: html`${swatch}<span>${initialColor.asString()}</span>`,
          asyncEvalCallback,
        };
      });
      if (evaluation) {
        return evaluation;
      }
    }

    if (colors.some(color => !color)) {
      context.callbacks.onColor?.(null, match);
      return contentChild;
    }
    const {onColor} = context.callbacks;
    if (onColor) {
      onColor(colorMixText, match);
    }

    // clang-format off
    const swatchTemplate = html`<span
        style="display: contents"
        ${Directives.ref(el => {
          swatchContainer = el as HTMLElement|undefined;
          if (swatchContainer) {
            COLOR_MIX_VIEW({colorMixText, colors, tooltipId}, undefined, swatchContainer);
          }
        })}
      ></span>`;
    if (!tooltipId) {
      return html`${swatchTemplate}${contentChild}`;
    }
    return html`${swatchTemplate}${contentChild}<devtools-tooltip
        id=${tooltipId}
        variant=rich
        jslogContext=elements.css-color-mix
      >${ifExpanded(() => {
        const color = mixedColor(swatchContainer?.querySelector('.color-mix-swatch') ?? null);
        if (!color) {
          return nothing;
        }
        const rgb = color.as(Common.Color.Format.HEX);
        return html`${rgb.isGamutClipped() ? color.asString() : rgb.asString()}`;
      })}</devtools-tooltip>`;
    // clang-format on
  }
}

const ContrastColorRendererBase: RendererBase<SDK.CSSPropertyParserMatchers.ContrastColorMatch> =
    rendererBase(SDK.CSSPropertyParserMatchers.ContrastColorMatch);
// clang-format off
export class ContrastColorRenderer extends ContrastColorRendererBase {
  // clang-format on
  readonly #propertyData: StylePropertyData|null;
  readonly #stylesContainer: StylesContainer;
  constructor(stylesContainer: StylesContainer, propertyData: StylePropertyData|null) {
    super();
    this.#propertyData = propertyData;
    this.#stylesContainer = stylesContainer;
  }

  override render(match: SDK.CSSPropertyParserMatchers.ContrastColorMatch, context: RenderingContext): LitTemplate {
    const content = html`<span>contrast-color(${Renderer.render(match.color, context)})</span>`;

    if (context.matchedResult.hasUnresolvedSubstitutions(match.node)) {
      return content;
    }

    const colorText = context.matchedResult.getComputedText(match.node);
    const fakeSpan = document.body.appendChild(document.createElement('span'));
    fakeSpan.style.color = colorText;
    const resolvedColorText = window.getComputedStyle(fakeSpan).color;
    fakeSpan.remove();

    const color = Common.Color.parse(resolvedColorText);
    if (!color) {
      return content;
    }

    const colorSwatch =
        new ColorRenderer(this.#stylesContainer, this.#propertyData).renderColorSwatch(color, match, context);

    return this.#propertyData?.editable() ?
        html`<devtools-widget ${widget(EditableContent)}>${colorSwatch}${content}</devtools-widget>` :
        html`${colorSwatch}${content}`;
  }
}

const AngleRendererBase: RendererBase<SDK.CSSPropertyParserMatchers.AngleMatch> =
    rendererBase(SDK.CSSPropertyParserMatchers.AngleMatch);
// clang-format off
export class AngleRenderer extends AngleRendererBase {
  // clang-format on
  readonly #propertyData: StylePropertyData|null;
  readonly #onPopoverToggled = (open: boolean, cssAngle: CSSAngle): void => {
    const section = this.#propertyData?.section();
    if (!section || !this.#propertyData) {
      return;
    }

    if (open) {
      this.#propertyData.stylesContainer().hideAllPopovers();
      this.#propertyData.stylesContainer().activeCSSAngle = cssAngle;
      Host.userMetrics.swatchActivated(Host.UserMetrics.SwatchType.ANGLE);
    }

    section.element.classList.toggle('has-open-popover', open);
    this.#propertyData.stylesContainer().setEditingStyle(open);

    // Commit the value as a major change after the angle popover is closed.
    if (!open) {
      void this.#propertyData.applyStyleText(this.#propertyData.renderedPropertyText(), true);
    }
  };

  constructor(propertyData: StylePropertyData|null) {
    super();
    this.#propertyData = propertyData;
  }

  override render(match: SDK.CSSPropertyParserMatchers.AngleMatch, context: RenderingContext): LitTemplate {
    const angleText = match.text;
    if (!this.#propertyData?.editable()) {
      return html`${angleText}`;
    }
    const propertyData = this.#propertyData;
    const containingPane =
        propertyData.stylesContainer().element.enclosingNodeOrSelfWithClass('style-panes-wrapper') as HTMLElement;
    // Use the containing color or linear-gradient as the angle editor background. A color is always nearer than a
    // gradient.
    const container = context.findParent(match.node, SDK.CSSPropertyParserMatchers.ColorMatch) ??
        context.findParent(match.node, SDK.CSSPropertyParserMatchers.LinearGradientMatch);
    const backgroundNode =
        container && !context.matchedResult.hasUnresolvedSubstitutions(container.node) ? container.node : null;
    const initialPropertyValue = backgroundNode ? context.matchedResult.getComputedText(backgroundNode) : '';

    const onValueChanged = async(value: string, cssAngle: CSSAngle): Promise<void> => {
      cssAngle.element.dispatchEvent(new ValueEditEvent(value));
      context.recordEdit(match, value);
      if (backgroundNode) {
        cssAngle.updateProperty(context.matchedResult.getComputedText(backgroundNode, m => m === match ? value : null));
      }
      const angle = CSSAngleUtils.parseText(value);
      if (angle) {
        context.callbacks.onAngle?.(angle);
      }
      await propertyData.applyStyleText(propertyData.renderedPropertyText(), false);
    };

    const onUnitChanged = (value: string, cssAngle: CSSAngle): void => {
      cssAngle.element.dispatchEvent(new ValueEditEvent(value));
      context.recordEdit(match, value);
    };

    // clang-format off
    return html`<devtools-widget ${widget(EditableContent)}><devtools-widget
      slot="icon"
      class="css-angle-widget"
      jslog=${VisualLogging.showStyleEditor().track({click: true}).context('css-angle')}
      ${widget(CSSAngle, {
        angleText,
        containingPane,
        propertyValue: initialPropertyValue,
        onPopoverToggled: this.#onPopoverToggled,
        onValueChanged,
        onUnitChanged,
      })}
    ></devtools-widget>${angleText}</devtools-widget>`;
    // clang-format on
  }
}

const LinkableNameRendererBase: RendererBase<SDK.CSSPropertyParserMatchers.LinkableNameMatch> =
    rendererBase(SDK.CSSPropertyParserMatchers.LinkableNameMatch);
// clang-format off
export class LinkableNameRenderer extends LinkableNameRendererBase {
  // clang-format on
  readonly #matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles;
  readonly #stylesContainer: StylesContainer;
  constructor(matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles, stylesContainer: StylesContainer) {
    super();
    this.#matchedStyles = matchedStyles;
    this.#stylesContainer = stylesContainer;
  }

  #getLinkData(match: SDK.CSSPropertyParserMatchers.LinkableNameMatch):
      {jslogContext: string, metric: null|Host.UserMetrics.SwatchType, ruleBlock: string, isDefined: boolean} {
    switch (match.propertyName) {
      case SDK.CSSPropertyParserMatchers.LinkableNameProperties.ANIMATION:
      case SDK.CSSPropertyParserMatchers.LinkableNameProperties.ANIMATION_NAME:
        return {
          jslogContext: 'css-animation-name',
          metric: Host.UserMetrics.SwatchType.ANIMATION_NAME_LINK,
          ruleBlock: '@keyframes',
          isDefined: Boolean(this.#matchedStyles.keyframes().find(kf => kf.name().text === match.text)),
        };
      case SDK.CSSPropertyParserMatchers.LinkableNameProperties.FONT_PALETTE:
        return {
          jslogContext: 'css-font-palette',
          metric: null,
          ruleBlock: '',  // Not used
          isDefined: Boolean(this.#matchedStyles.atRules().find(ar => ar.type() === 'font-palette-values' &&
                                                                    ar.name()?.text === match.text)),
        };
      case SDK.CSSPropertyParserMatchers.LinkableNameProperties.LIST_STYLE:
      case SDK.CSSPropertyParserMatchers.LinkableNameProperties.LIST_STYLE_TYPE:
        return {
          jslogContext: 'css-list-style-type',
          metric: null,
          ruleBlock: '',  // Not used
          isDefined: Boolean(this.#matchedStyles.atRules().find(ar => ar.type() === 'counter-style' &&
                                                                    ar.name()?.text === match.text)),
        };
      case SDK.CSSPropertyParserMatchers.LinkableNameProperties.POSITION_TRY:
      case SDK.CSSPropertyParserMatchers.LinkableNameProperties.POSITION_TRY_FALLBACKS:
        return {
          jslogContext: 'css-position-try',
          metric: Host.UserMetrics.SwatchType.POSITION_TRY_LINK,
          ruleBlock: '@position-try',
          isDefined: Boolean(this.#matchedStyles.positionTryRules().find(pt => pt.name().text === match.text)),
        };
    }
  }

  override render(match: SDK.CSSPropertyParserMatchers.LinkableNameMatch): LitTemplate {
    const {metric, jslogContext, ruleBlock, isDefined} = this.#getLinkData(match);
    // clang-format off
    const swatch = ElementsComponents.LinkSwatch.renderLinkSwatch({
      text: match.text,
      title: isDefined ? undefined : i18nString(UIStrings.sIsNotDefined, {PH1: match.text}),
      isDefined,
      onLinkActivate: (): void => {
        metric && Host.userMetrics.swatchActivated(metric);
        if (match.propertyName === SDK.CSSPropertyParserMatchers.LinkableNameProperties.FONT_PALETTE) {
          this.#stylesContainer.jumpToFontPaletteDefinition(match.text);
        } else if (
            match.propertyName === SDK.CSSPropertyParserMatchers.LinkableNameProperties.LIST_STYLE ||
            match.propertyName === SDK.CSSPropertyParserMatchers.LinkableNameProperties.LIST_STYLE_TYPE) {
          this.#stylesContainer.jumpToCounterStyleDefinition(match.text);
        } else {
          this.#stylesContainer.jumpToSectionBlock(`${ruleBlock} ${match.text}`);
        }
      },
      jslogContext,
    });

    if (match.propertyName === SDK.CSSPropertyParserMatchers.LinkableNameProperties.ANIMATION ||
        match.propertyName === SDK.CSSPropertyParserMatchers.LinkableNameProperties.ANIMATION_NAME) {
      const node = this.#stylesContainer.node();
      const animationModel = node?.domModel().target().model(SDK.AnimationModel.AnimationModel);
      const icon = node && animationModel ?
          until(animationModel.getAnimationGroupForAnimation(match.text, node.id).then(maybeAnimationGroup =>
              maybeAnimationGroup ? html`<devtools-icon
                  class="open-in-animations-panel"
                  name="animation"
                  jslog=${VisualLogging.link('open-in-animations-panel').track({click: true})}
                  role="button"
                  title=${i18nString(UIStrings.jumpToAnimationsPanel)}
                  @mouseup=${(ev: Event) => {
                    ev.consume(true);
                    void Common.Revealer.reveal(maybeAnimationGroup);
                  }}></devtools-icon>` : nothing)) :
          nothing;
      return html`<span>${icon}${swatch}</span>`;
    }
    // clang-format on

    return swatch;
  }
}

const BezierRendererBase: RendererBase<SDK.CSSPropertyParserMatchers.BezierMatch> =
    rendererBase(SDK.CSSPropertyParserMatchers.BezierMatch);
// clang-format off
export class BezierRenderer extends BezierRendererBase {
  // clang-format on
  readonly #propertyData: StylePropertyData|null;
  constructor(propertyData: StylePropertyData|null) {
    super();
    this.#propertyData = propertyData;
  }
  override render(match: SDK.CSSPropertyParserMatchers.BezierMatch, context: RenderingContext): LitTemplate {
    const nodes =
        match.node.name === 'CallExpression' ? Renderer.render(ASTUtils.children(match.node), context) : match.text;
    if (!this.#propertyData?.editable() ||
        !InlineEditor.AnimationTimingModel.AnimationTimingModel.parse(
            context.matchedResult.getComputedText(match.node))) {
      return html`${nodes}`;
    }
    const swatchPopoverHelper = this.#propertyData.stylesContainer().swatchPopoverHelper();
    const icon = createIcon('bezier-curve-filled', 'bezier-swatch-icon');
    icon.slot = 'icon';
    icon.setAttribute('jslog', `${VisualLogging.showStyleEditor('bezier')}`);
    icon.tabIndex = -1;
    icon.addEventListener('click', () => {
      Host.userMetrics.swatchActivated(Host.UserMetrics.SwatchType.ANIMATION_TIMING);
    });
    new BezierPopoverIcon({propertyData: this.#propertyData, swatchPopoverHelper, swatch: icon, match, context});
    return html`<devtools-widget class="bezier-icon-and-text" ${widget(EditableContent)}>${icon}${
        nodes}</devtools-widget>`;
  }
}

const AutoBaseRendererBase: RendererBase<SDK.CSSPropertyParserMatchers.AutoBaseMatch> =
    rendererBase(SDK.CSSPropertyParserMatchers.AutoBaseMatch);
// clang-format off
export class AutoBaseRenderer extends AutoBaseRendererBase {
  readonly #computedStyleExtraFields : Protocol.CSS.ComputedStyleExtraFields|null;
  // clang-format on

  constructor(computedStyle: Map<string, string>,
              computedStyleExtraFields: Protocol.CSS.ComputedStyleExtraFields|null) {
    super();
    this.#computedStyleExtraFields = computedStyleExtraFields;
  }

  override render(match: SDK.CSSPropertyParserMatchers.AutoBaseMatch, context: RenderingContext): LitTemplate {
    const auto = Renderer.render(match.auto, context);
    const base = Renderer.render(match.base, context);

    // TODO(crbug.com/475522248): Consider cases with nested elements which
    // support base appearance and ensure the logic matches StyleAdjuster in blink.
    const isAppearanceBase = Boolean(this.#computedStyleExtraFields?.isAppearanceBase);
    // clang-format off
    return html`<span>-internal-auto-base(<span class=${classMap({'inactive-value': isAppearanceBase})}>${auto}</span>,
        <span class=${classMap({'inactive-value': !isAppearanceBase})}>${base}</span>)</span>`;
    // clang-format on
  }
}

export const enum ShadowPropertyType {
  X = 'x',
  Y = 'y',
  SPREAD = 'spread',
  BLUR = 'blur',
  INSET = 'inset',
  COLOR = 'color',
}

interface ShadowProperty {
  value: string|CodeMirror.SyntaxNode;
  source: CodeMirror.SyntaxNode|null;
  expansionContext: RenderingContext|null;
  propertyType: ShadowPropertyType;
}

type ShadowLengthProperty = ShadowProperty&{
  length: InlineEditor.CSSShadowEditor.CSSLength,
  propertyType: Exclude<ShadowPropertyType, ShadowPropertyType.INSET|ShadowPropertyType.COLOR>,
};

// A part of a shadow as it is rendered: either text, or a node together with the context to render and read it in.
type ShadowPart = string|{node: CodeMirror.SyntaxNode, context: RenderingContext};

/**
 * The shadow model is an abstraction over the various shadow properties on the one hand and the order they were defined
 * in on the other, so that modifications through the shadow editor can retain the property order in the authored text.
 * The model also looks through var()s by keeping a mapping between individual properties and any var()s they are coming
 * from, replacing the var() functions as needed with concrete values when edited.
 **/
export class ShadowModel implements InlineEditor.CSSShadowEditor.CSSShadowModel {
  readonly #properties: ShadowProperty[];
  readonly #shadowType: SDK.CSSPropertyParserMatchers.ShadowType;
  readonly #context: RenderingContext;

  constructor(shadowType: SDK.CSSPropertyParserMatchers.ShadowType, properties: ShadowProperty[],
              context: RenderingContext) {
    this.#shadowType = shadowType;
    this.#properties = properties;
    this.#context = context;
  }
  isBoxShadow(): boolean {
    return this.#shadowType === SDK.CSSPropertyParserMatchers.ShadowType.BOX_SHADOW;
  }
  inset(): boolean {
    return Boolean(this.#properties.find(property => property.propertyType === ShadowPropertyType.INSET));
  }
  #length(lengthType: ShadowLengthProperty['propertyType']): InlineEditor.CSSShadowEditor.CSSLength {
    return this.#properties.find((property): property is ShadowLengthProperty => property.propertyType === lengthType)
               ?.length ??
        InlineEditor.CSSShadowEditor.CSSLength.zero();
  }
  offsetX(): InlineEditor.CSSShadowEditor.CSSLength {
    return this.#length(ShadowPropertyType.X);
  }
  offsetY(): InlineEditor.CSSShadowEditor.CSSLength {
    return this.#length(ShadowPropertyType.Y);
  }
  blurRadius(): InlineEditor.CSSShadowEditor.CSSLength {
    return this.#length(ShadowPropertyType.BLUR);
  }
  spreadRadius(): InlineEditor.CSSShadowEditor.CSSLength {
    return this.#length(ShadowPropertyType.SPREAD);
  }

  #needsExpansion(property: ShadowProperty): boolean {
    return Boolean(property.expansionContext && property.source);
  }

  #expandPropertyIfNeeded(property: ShadowProperty): void {
    if (this.#needsExpansion(property)) {
      // Rendering prefers `source` if present. It's sufficient to clear it in order to switch rendering to render the
      // individual properties directly.
      const source = property.source;
      this.#properties.filter(property => property.source === source).forEach(property => {
        property.source = null;
      });
    }
  }

  #expandOrGetProperty(propertyType: Exclude<ShadowPropertyType, ShadowLengthProperty['propertyType']>):
      {property: ShadowProperty|undefined, index: number};
  #expandOrGetProperty(propertyType: ShadowLengthProperty['propertyType']):
      {property: ShadowLengthProperty|undefined, index: number};
  #expandOrGetProperty(propertyType: ShadowPropertyType): {property: ShadowProperty|undefined, index: number} {
    const index = this.#properties.findIndex(property => property.propertyType === propertyType);
    const property = index >= 0 ? this.#properties[index] : undefined;
    property && this.#expandPropertyIfNeeded(property);
    return {property, index};
  }

  setInset(inset: boolean): void {
    if (!this.isBoxShadow()) {
      return;
    }

    const {property, index} = this.#expandOrGetProperty(ShadowPropertyType.INSET);
    if (property) {
      // For `inset`, remove the entry if value is false, otherwise don't touch it.
      if (!inset) {
        this.#properties.splice(index, 1);
      }
    } else {
      this.#properties.unshift(
          {value: 'inset', source: null, expansionContext: null, propertyType: ShadowPropertyType.INSET});
    }
  }
  #setLength(value: InlineEditor.CSSShadowEditor.CSSLength, propertyType: ShadowLengthProperty['propertyType']): void {
    const {property} = this.#expandOrGetProperty(propertyType);
    if (property) {
      property.value = value.asCSSText();
      property.length = value;
      property.source = null;
    } else {
      // Lengths are ordered X, Y, Blur, Spread, with the latter two being optional. When inserting an optional property
      // we need to insert it after Y or after Blur, depending on what's being inserted and which properties are
      // present.
      const insertionIdx = 1 +
          this.#properties.findLastIndex(
              property => property.propertyType === ShadowPropertyType.Y ||
                  (propertyType === ShadowPropertyType.SPREAD && property.propertyType === ShadowPropertyType.BLUR));
      if (insertionIdx > 0 && insertionIdx < this.#properties.length &&
          this.#needsExpansion(this.#properties[insertionIdx]) &&
          this.#properties[insertionIdx - 1].source === this.#properties[insertionIdx].source) {
        // This prevents the edge case where insertion after the last length would break up a group of values that
        // require expansion.
        this.#expandPropertyIfNeeded(this.#properties[insertionIdx]);
      }
      this.#properties.splice(
          insertionIdx, 0,
          {value: value.asCSSText(), length: value, source: null, expansionContext: null, propertyType} as
              ShadowLengthProperty);
    }
  }
  setOffsetX(value: InlineEditor.CSSShadowEditor.CSSLength): void {
    this.#setLength(value, ShadowPropertyType.X);
  }
  setOffsetY(value: InlineEditor.CSSShadowEditor.CSSLength): void {
    this.#setLength(value, ShadowPropertyType.Y);
  }
  setBlurRadius(value: InlineEditor.CSSShadowEditor.CSSLength): void {
    this.#setLength(value, ShadowPropertyType.BLUR);
  }
  setSpreadRadius(value: InlineEditor.CSSShadowEditor.CSSLength): void {
    if (this.isBoxShadow()) {
      this.#setLength(value, ShadowPropertyType.SPREAD);
    }
  }

  // What the shadow consists of, in the order it is rendered in: the text of properties that were set through the
  // model, and the nodes of everything else together with the context to render and read them in.
  #parts(): ShadowPart[] {
    const parts: ShadowPart[] = [];
    let previousSource = null;
    for (const property of this.#properties) {
      if (!property.source || property.source !== previousSource) {
        // If `source` is present on the property that means it came from a var() and we'll use that to render.
        if (property.source) {
          parts.push({node: property.source, context: this.#context});
        } else if (typeof property.value === 'string') {
          parts.push(property.value);
        } else {
          parts.push({node: property.value, context: property.expansionContext ?? this.#context});
        }
      }
      previousSource = property.source;
    }
    return parts;
  }

  renderContents(): LitTemplate {
    const parts: Array<string|LitTemplate> = [];
    for (const part of this.#parts()) {
      if (parts.length > 0) {
        parts.push(' ');
      }
      parts.push(typeof part === 'string' ? part : Renderer.render(part.node, part.context));
    }
    return html`${parts}`;
  }

  // The text of the shadow as `renderContents` renders it, including the changes that renderers recorded for its parts.
  text(): string {
    const texts = this.#parts().map(part => {
      if (typeof part === 'string') {
        return part;
      }
      const {node, context} = part;
      return context.edits?.textRange(node, node) ?? context.ast.text(node);
    });
    return texts.join(' ');
  }
}

interface ShadowWidgetViewInput {
  model: ShadowModel;
  showPopover: (model: ShadowModel, anchorElement: HTMLElement) => void;
}

type ShadowWidgetView = (input: ShadowWidgetViewInput, output: undefined, target: HTMLElement) => void;

const SHADOW_WIDGET_DEFAULT_VIEW: ShadowWidgetView = (input, _output, target) => {
  // clang-format off
  render(html`${renderCSSShadowSwatch({
    onClick: event => {
      event.consume(true);
      input.showPopover(input.model, event.currentTarget as HTMLElement);
    },
    onKeydown: event => {
      if (!event.isComposing && Platform.KeyboardUtilities.isEnterOrSpaceKey(event)) {
        event.consume(true);
        input.showPopover(input.model, event.currentTarget as HTMLElement);
      }
    },
    onMousedown: event => event.consume(),
  })}${input.model.renderContents()}`, target);
  // clang-format on
};

class ShadowWidget extends UI.Widget.Widget {
  readonly #view: ShadowWidgetView;
  #model?: ShadowModel;
  #propertyData?: StylePropertyData;
  #popoverHelper?: ShadowSwatchPopoverHelper;

  constructor(element?: HTMLElement, view: ShadowWidgetView = SHADOW_WIDGET_DEFAULT_VIEW) {
    super(element);
    this.element.classList.remove('widget');
    this.#view = view;
  }

  set model(model: ShadowModel) {
    if (this.#model === model) {
      return;
    }
    this.#model = model;
    this.performUpdate();
  }

  set propertyData(propertyData: StylePropertyData) {
    if (this.#propertyData === propertyData) {
      return;
    }
    this.#propertyData = propertyData;
    this.#popoverHelper =
        new ShadowSwatchPopoverHelper(propertyData, propertyData.stylesContainer().swatchPopoverHelper());
    this.#popoverHelper.addEventListener(ShadowEvents.SHADOW_CHANGED, () => {
      this.performUpdate();
      void propertyData.applyStyleText(propertyData.renderedPropertyText(), false);
    });
    this.performUpdate();
  }

  override performUpdate(): void {
    if (!this.#model || !this.#popoverHelper) {
      return;
    }
    const popoverHelper = this.#popoverHelper;
    this.#view({
      model: this.#model,
      showPopover: (model, anchorElement) => {
        Host.userMetrics.swatchActivated(Host.UserMetrics.SwatchType.SHADOW);
        popoverHelper.showPopover(model, anchorElement);
      },
    },
               undefined, this.contentElement);
  }
}

const ShadowRendererBase: RendererBase<SDK.CSSPropertyParserMatchers.ShadowMatch> =
    rendererBase(SDK.CSSPropertyParserMatchers.ShadowMatch);
// clang-format off
export class ShadowRenderer extends ShadowRendererBase {
  readonly #propertyData: StylePropertyData|null;
  // clang-format on
  constructor(propertyData: StylePropertyData|null) {
    super();
    this.#propertyData = propertyData;
  }

  shadowModel(shadow: CodeMirror.SyntaxNode[], shadowType: SDK.CSSPropertyParserMatchers.ShadowType,
              context: RenderingContext): null|ShadowModel {
    const properties: Array<ShadowProperty|ShadowLengthProperty> = [];
    const missingLengths: Array<ShadowLengthProperty['propertyType']> =
        [ShadowPropertyType.SPREAD, ShadowPropertyType.BLUR, ShadowPropertyType.Y, ShadowPropertyType.X];
    let stillAcceptsLengths = true;

    // We're parsing the individual shadow properties into an array here retaining the ordering. This also looks through
    // var() functions by re-parsing the variable values on the fly. For properties coming from a var() we're keeping
    // track of their origin to allow for adhoc expansion when one of those properties is edited.

    const queue: Array<{
      value: CodeMirror.SyntaxNode,
      source: CodeMirror.SyntaxNode,
      match: SDK.CSSPropertyParser.Match | undefined,
      expansionContext: RenderingContext | null,
    }> = shadow.map(value =>
                        ({value, source: value, match: context.matchedResult.getMatch(value), expansionContext: null}));
    for (let item = queue.shift(); item; item = queue.shift()) {
      const {value, source, match, expansionContext} = item;
      const text = (expansionContext ?? context).ast.text(value);
      if (value.name === 'NumberLiteral') {
        if (!stillAcceptsLengths) {
          return null;
        }
        const propertyType = missingLengths.pop();
        if (propertyType === undefined ||
            (propertyType === ShadowPropertyType.SPREAD &&
             shadowType === SDK.CSSPropertyParserMatchers.ShadowType.TEXT_SHADOW)) {
          return null;
        }
        const length = InlineEditor.CSSShadowEditor.CSSLength.parse(text);
        if (!length) {
          return null;
        }
        properties.push({value, source, length, propertyType, expansionContext});
      } else if (match instanceof SDK.CSSPropertyParserMatchers.VariableMatch) {
        // This doesn't come from any computed text, so we can rely on context here
        const computedValue = context.matchedResult.getComputedText(value);
        const computedValueAst = SDK.CSSPropertyParser.tokenizeDeclaration('--property', computedValue);
        if (!computedValueAst) {
          return null;
        }
        const matches = SDK.CSSPropertyParser.BottomUpTreeMatching.walkExcludingSuccessors(
            computedValueAst, [new SDK.CSSPropertyParserMatchers.ColorMatcher()]);
        if (matches.hasUnresolvedSubstitutions(matches.ast.tree)) {
          return null;
        }
        // Once the var() is replaced with its expansion, the nodes of the expansion are rendered by the renderers, which
        // record their changes in the tracking of the expansion.
        const trackedContext = new RenderingContext(computedValueAst, null, context.renderers, matches, undefined,
                                                    undefined, undefined, new ValueUpdateTracking(computedValueAst));
        queue.unshift(
            ...ASTUtils.siblings(ASTUtils.declValue(matches.ast.tree)).map(matchedNode => ({
                                                                             value: matchedNode,
                                                                             source: value,
                                                                             match: matches.getMatch(matchedNode),
                                                                             expansionContext: trackedContext,
                                                                           })));
      } else {
        // The length properties must come in one block, so if there were any lengths before, followed by a non-length
        // property, we will not allow any future lengths.
        stillAcceptsLengths = missingLengths.length === 4;
        if (value.name === 'ValueName' && text.toLowerCase() === 'inset') {
          if (shadowType === SDK.CSSPropertyParserMatchers.ShadowType.TEXT_SHADOW ||
              properties.find(({propertyType}) => propertyType === ShadowPropertyType.INSET)) {
            return null;
          }
          properties.push({value, source, propertyType: ShadowPropertyType.INSET, expansionContext});
        } else if (match instanceof SDK.CSSPropertyParserMatchers.ColorMatch ||
                   match instanceof SDK.CSSPropertyParserMatchers.ColorMixMatch ||
                   match instanceof SDK.CSSPropertyParserMatchers.ContrastColorMatch) {
          if (properties.find(({propertyType}) => propertyType === ShadowPropertyType.COLOR)) {
            return null;
          }
          properties.push({value, source, propertyType: ShadowPropertyType.COLOR, expansionContext});
        } else if (value.name !== 'Comment' && value.name !== 'Important') {
          return null;
        }
      }
    }
    if (missingLengths.length > 2) {
      // X and Y are mandatory
      return null;
    }
    return new ShadowModel(shadowType, properties, context);
  }

  override render(match: SDK.CSSPropertyParserMatchers.ShadowMatch, context: RenderingContext): LitTemplate {
    const shadows = ASTUtils.split(ASTUtils.siblings(ASTUtils.declValue(match.node)));
    const result: Array<Node|LitTemplate> = [];
    // The text of the whole value is put together from the shadows below, so the changes that renderers make to their
    // parts need to be recorded in a tracking of their own to not be hidden by it.
    const nestedEdits = new ValueUpdateTracking(context.ast);
    const nestedContext = new RenderingContext(context.ast, context.property, context.renderers, context.matchedResult,
                                               context.options, context.tracing, context.signal, nestedEdits);
    // Reads the text of each shadow when it is needed, since the user can change it with the shadow editor.
    const texts: Array<() => string> = [];

    for (const shadow of shadows) {
      const model = this.shadowModel(shadow, match.shadowType, nestedContext);
      const isImportant = shadow.find(node => node.name === 'Important');

      if (shadow !== shadows[0]) {
        result.push(document.createTextNode(', '));
      }

      if (!model || !this.#propertyData?.editable()) {
        result.push(Renderer.render(shadow, nestedContext));
        texts.push(() => nestedEdits.textRange(...ASTUtils.range(shadow)));
        continue;
      }

      result.push(
          html`<devtools-widget ${widget(ShadowWidget, {model, propertyData: this.#propertyData})}></devtools-widget>`);
      texts.push(() =>
                     isImportant ? `${model.text()} ${nestedEdits.textRange(isImportant, isImportant)}` : model.text());

      if (isImportant) {
        result.push(document.createTextNode(' '), Renderer.render(isImportant, nestedContext));
      }
    }

    context.recordEdit(match, () => texts.map(text => text()).join(', '));
    return html`${result}`;
  }
}

const GridTemplateRendererBase: RendererBase<SDK.CSSPropertyParserMatchers.GridTemplateMatch> =
    rendererBase(SDK.CSSPropertyParserMatchers.GridTemplateMatch);
// clang-format off
export class GridTemplateRenderer extends GridTemplateRendererBase {
  // clang-format on
  override render(match: SDK.CSSPropertyParserMatchers.GridTemplateMatch, context: RenderingContext): LitTemplate {
    if (match.lines.length <= 1) {
      return Renderer.render(ASTUtils.siblings(ASTUtils.declValue(match.node)), context);
    }

    const indent = Common.Settings.Settings.instance().resolve(SDK.SDKSettings.textEditorIndentSettingDescriptor).get();
    return html`${match.lines.map(line => {
      const lines = Renderer.render(line, context);
      return html`<br><span class="styles-clipboard-only">${indent.repeat(2)}</span>${lines}`;
    })}`;
  }
}

export const SHORTHANDS_FOR_PERCENTAGES: Set<string> = new Set([
  'inset',
  'inset-block',
  'inset-inline',
  'margin',
  'margin-block',
  'margin-inline',
  'padding',
  'padding-block',
  'padding-inline',
]);

async function resolveValues(stylesContainer: StylesContainer, propertyName: string, match: SDK.CSSPropertyParser.Match,
                             context: RenderingContext, ...values: string[]): Promise<string[]|null|undefined> {
  // We want to resolve values against the original property we're tracing and not the property we're substituting,
  // so try to look up the original name.
  propertyName = context.tracing?.propertyName ?? context.matchedResult.ast.propertyName ?? propertyName;

  if (SHORTHANDS_FOR_PERCENTAGES.has(propertyName) &&
      (context.tracing?.expandPercentagesInShorthands ?? context.matchedResult.getLonghandValuesCount() > 1)) {
    propertyName = context.getComputedLonghandName(match.node) ?? propertyName;
  }
  const nodeId = stylesContainer.node()?.id;
  if (nodeId === undefined) {
    return null;
  }

  return (await stylesContainer.cssModel()?.resolveValues(propertyName, nodeId, ...values)) ??
      (await stylesContainer.cssModel()?.resolveValues(undefined, nodeId, ...values));
}

const LengthRendererBase: RendererBase<SDK.CSSPropertyParserMatchers.LengthMatch> =
    rendererBase(SDK.CSSPropertyParserMatchers.LengthMatch);
// clang-format off
export class LengthRenderer extends LengthRendererBase {
  // clang-format on
  readonly #stylesContainer: StylesContainer;
  readonly #propertyData: StylePropertyData|null;
  readonly #propertyName: string;
  constructor(stylesContainer: StylesContainer, propertyName: string, propertyData: StylePropertyData|null) {
    super();
    this.#stylesContainer = stylesContainer;
    this.#propertyData = propertyData;
    this.#propertyName = propertyName;
  }

  override render(match: SDK.CSSPropertyParserMatchers.LengthMatch, context: RenderingContext): LitTemplate {
    const template = html`${match.text}`;
    const evaluation =
        context.tracing?.applyEvaluation([], () => ({
                                               template,
                                               asyncEvalCallback: () => this.getTooltipValue(match, context),
                                             }));
    const tooltipId = getTooltipId(this.#propertyData, 'length');
    if (evaluation || !tooltipId) {
      return html`<span tabindex=-1>${evaluation ?? template}</span>`;
    }
    // clang-format off
    return html`<span tabindex=-1 aria-details=${tooltipId}>${template}</span><devtools-tooltip
      variant=rich
      id=${tooltipId}
      jslogContext=length-popover
    >${ifExpanded(async () => (await this.getTooltipValue(match, context)) ?? template)}</devtools-tooltip>`;
    // clang-format on
  }

  async getTooltipValue(match: SDK.CSSPropertyParser.Match, context: RenderingContext): Promise<LitTemplate|null> {
    const pixelValue =
        (await resolveValues(this.#stylesContainer, this.#propertyName, match, context, match.text))?.[0];
    if (context.signal?.aborted || !pixelValue || pixelValue === match.text) {
      return null;
    }
    return html`${pixelValue}`;
  }
}

const BaseFunctionRendererBase: RendererBase<SDK.CSSPropertyParserMatchers.BaseFunctionMatch<string>> =
    rendererBase(SDK.CSSPropertyParserMatchers.BaseFunctionMatch);
// clang-format off
export class BaseFunctionRenderer extends BaseFunctionRendererBase {
  // clang-format on
  readonly #stylesContainer: StylesContainer;
  readonly #matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles;
  readonly #computedStyles: Map<string, string>;
  readonly #computedStyleExtraFields: Protocol.CSS.ComputedStyleExtraFields|null;
  readonly #propertyData: StylePropertyData|null;
  readonly #propertyName: string;
  constructor(stylesContainer: StylesContainer, matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles,
              computedStyles: Map<string, string>, computedStyleExtraFields: Protocol.CSS.ComputedStyleExtraFields|null,
              propertyName: string, propertyData: StylePropertyData|null) {
    super();
    this.#matchedStyles = matchedStyles;
    this.#computedStyles = computedStyles;
    this.#computedStyleExtraFields = computedStyleExtraFields;
    this.#stylesContainer = stylesContainer;
    this.#propertyData = propertyData;
    this.#propertyName = propertyName;
  }

  #renderArgs(renderedArgs: LitTemplate[], activeArgs?: boolean[]): TemplateResult {
    return html`${renderedArgs.map((arg, idx) => {
      const classes = classMap({'inactive-value': activeArgs?.[idx] === false});
      return html`${idx === 0 ? nothing : ', '}<span class=${classes}>${arg}</span>`;
    })}`;
  }

  override render(match: SDK.CSSPropertyParserMatchers.BaseFunctionMatch<string>,
                  context: RenderingContext): LitTemplate {
    const childTracingContexts = context.tracing?.evaluation(match.args, {match, context});
    const renderedArgs =
        match.args.map((arg, idx) => Renderer.render(
                           arg, childTracingContexts ? childTracingContexts[idx].renderingContext(context) : context));
    const func = this.#propertyData ?
        getTracingTooltip(match.func, match.node, this.#matchedStyles, this.#computedStyles,
                          this.#computedStyleExtraFields, context, this.#stylesContainer,
                          this.#propertyData.tooltipIdFactory, this.#propertyData.property,
                          this.#propertyData.parentShorthand()?.property.name) :
        match.func;
    const args = this.#renderArgs(renderedArgs);

    if (childTracingContexts) {
      const template = html`${func}(${args})`;
      const evaluation = context.tracing?.applyEvaluation(
          childTracingContexts, () => ({template, asyncEvalCallback: () => this.applyEvaluation(match, context)}));
      if (evaluation) {
        return html`<span>${evaluation}</span>`;
      }
    } else if (match instanceof SDK.CSSPropertyParserMatchers.MathFunctionMatch && !match.isArithmeticFunctionCall()) {
      return html`<span>${func}(${until(this.applyMathFunction(renderedArgs, match, context), args)})</span>`;
    }

    return html`<span>${func}(${args})</span>`;
  }

  async applyEvaluation(match: SDK.CSSPropertyParserMatchers.BaseFunctionMatch<string>,
                        context: RenderingContext): Promise<LitTemplate|null> {
    const value = context.matchedResult.getComputedText(match.node, match => {
      if (match instanceof SDK.CSSPropertyParserMatchers.RelativeColorChannelMatch) {
        const relativeColor =
            context.findParent(match.node, SDK.CSSPropertyParserMatchers.ColorMatch)?.relativeColor ?? null;
        return (relativeColor && match.getColorChannelValue(relativeColor)?.toFixed(3)) ?? null;
      }
      return null;
    });
    const evaled = await resolveValues(this.#stylesContainer, this.#propertyName, match, context, value);
    if (context.signal?.aborted || !evaled?.[0] || evaled[0] === value) {
      return null;
    }
    return html`${evaled[0]}`;
  }

  async applyMathFunction(renderedArgs: LitTemplate[], match: SDK.CSSPropertyParserMatchers.BaseFunctionMatch<string>,
                          context: RenderingContext): Promise<LitTemplate> {
    // To understand which argument was selected by the function, we evaluate the function as well as all the arguments
    // and compare the function result to the values of all its arguments. Evaluating the arguments eliminates nested
    // function calls and normalizes all units to px.
    const values = match.args.map(arg => {
      const text = context.matchedResult.getComputedTextRange(arg[0], arg[arg.length - 1]);
      // We wrap each argument in calc() so it becomes a valid standalone CSS value.
      // Standalone arithmetic expressions like `48px - 40px` are syntax errors in the CSS grammar unless wrapped in calc().
      // Without this wrapper, the browser's resolveValues() CDP command fails to parse and evaluate them.
      return `calc(${text})`;
    });
    values.unshift(context.matchedResult.getComputedText(match.node));
    const evaledArgs = await resolveValues(this.#stylesContainer, this.#propertyName, match, context, ...values);
    const functionResult = evaledArgs?.shift();
    if (context.signal?.aborted || !evaledArgs || !functionResult) {
      return this.#renderArgs(renderedArgs);
    }
    return this.#renderArgs(renderedArgs, evaledArgs.map(evaledArg => evaledArg === functionResult));
  }
}

export class MathFunctionRenderer extends BaseFunctionRenderer {
  override readonly matchType: typeof SDK.CSSPropertyParserMatchers.MathFunctionMatch =
      SDK.CSSPropertyParserMatchers.MathFunctionMatch;
}

export class CustomFunctionRenderer extends BaseFunctionRenderer {
  override readonly matchType: typeof SDK.CSSPropertyParserMatchers.CustomFunctionMatch =
      SDK.CSSPropertyParserMatchers.CustomFunctionMatch;
}

const AnchorFunctionRendererBase: RendererBase<SDK.CSSPropertyParserMatchers.AnchorFunctionMatch> =
    rendererBase(SDK.CSSPropertyParserMatchers.AnchorFunctionMatch);
// clang-format off
export class AnchorFunctionRenderer extends AnchorFunctionRendererBase {
  // clang-format on
  readonly #stylesContainer: StylesContainer;

  static async decorateAnchorForAnchorLink(stylesContainer: StylesContainer,
                                           {identifier, needsSpace}: {identifier?: string, needsSpace?: boolean}):
      Promise<LitTemplate> {
    const anchorNode = await stylesContainer.node()?.getAnchorBySpecifier(identifier) ?? undefined;

    if (!identifier && !anchorNode) {
      return nothing;
    }

    const onLinkActivate = (): void => {
      if (!anchorNode) {
        return;
      }
      void Common.Revealer.reveal(anchorNode, false);
    };
    const handleIconClick = (ev: MouseEvent): void => {
      ev.stopPropagation();
      onLinkActivate();
    };
    const onMouseEnter = (): void => {
      anchorNode?.highlight();
    };
    const onMouseLeave = (): void => {
      SDK.OverlayModel.OverlayModel.hideDOMNodeHighlight(SDK.TargetManager.TargetManager.instance());
    };

    if (identifier) {
      // clang-format off
      return html`${ElementsComponents.LinkSwatch.renderLinkSwatch({
        text: identifier,
        title: anchorNode ? undefined : i18nString(UIStrings.sIsNotDefined, {PH1: identifier}),
        isDefined: Boolean(anchorNode),
        jslogContext: 'anchor-link',
        onLinkActivate,
        onMouseEnter,
        onMouseLeave,
      })}${needsSpace ? ' ' : nothing}`;
      // clang-format on
    }
    // clang-format off
    return html`<devtools-icon
      role='button'
      title=${i18nString(UIStrings.jumpToAnchorNode)}
      class='icon-link'
      name='open-externally'
      jslog=${VisualLogging.action('jump-to-anchor-node').track({click: true})}
      @mouseenter=${onMouseEnter}
      @mouseleave=${onMouseLeave}
      @mousedown=${(ev: MouseEvent) => ev.stopPropagation()}
      @click=${handleIconClick}
    ></devtools-icon>${needsSpace ? ' ' : nothing}`;
    // clang-format on
  }

  constructor(stylesContainer: StylesContainer) {
    super();
    this.#stylesContainer = stylesContainer;
  }

  override render(match: SDK.CSSPropertyParserMatchers.AnchorFunctionMatch, context: RenderingContext): LitTemplate {
    if (match.node.name === 'VariableName') {
      // Link an anchor double-dashed ident to its matching anchor element.
      return html`<span>${
          until(AnchorFunctionRenderer.decorateAnchorForAnchorLink(this.#stylesContainer, {identifier: match.text}),
                match.text)}</span>`;
    }
    // The matcher passes a 'CallExpression' node with a functionName
    // ('anchor' or 'anchor-size') if the arguments need to have an implicit
    // anchor link swatch rendered.
    const args = ASTUtils.children(match.node.getChild('ArgList'));
    const remainingArgs = args.splice(1);
    return html`<span>${match.functionName}(${
        until(AnchorFunctionRenderer.decorateAnchorForAnchorLink(
            this.#stylesContainer,
            {needsSpace: remainingArgs.length > 1}))}${Renderer.render(remainingArgs, context)}</span>`;
  }
}

const PositionAnchorRendererBase: RendererBase<SDK.CSSPropertyParserMatchers.PositionAnchorMatch> =
    rendererBase(SDK.CSSPropertyParserMatchers.PositionAnchorMatch);
// clang-format off
export class PositionAnchorRenderer extends PositionAnchorRendererBase {
  readonly #stylesContainer: StylesContainer;
  // clang-format on

  constructor(stylesContainer: StylesContainer) {
    super();
    this.#stylesContainer = stylesContainer;
  }

  override render(match: SDK.CSSPropertyParserMatchers.PositionAnchorMatch): LitTemplate {
    return html`<span>${
        until(AnchorFunctionRenderer.decorateAnchorForAnchorLink(this.#stylesContainer, {identifier: match.text}),
              match.text)}</span>`;
  }
}

function findSiblingProperty(stylesContainer: StylesContainer, propertyData: StylePropertyData,
                             propertyName: string): StylePropertyData|undefined {
  const resolvedProperty = propertyData.matchedStyles().resolveProperty(propertyName, propertyData.property.ownerStyle);
  const activeSection = propertyData.section();
  if (resolvedProperty) {
    const allSections = stylesContainer.allSections();
    const sections = !allSections.includes(activeSection) ? [activeSection, ...allSections] : allSections;
    for (const section of sections) {
      const found = section.findProperty(resolvedProperty);
      if (found) {
        return found;
      }
    }
  }

  return activeSection.findProperty(propertyName);
}

const PositionAreaRendererBase: RendererBase<SDK.CSSPropertyParserMatchers.PositionAreaMatch> =
    rendererBase(SDK.CSSPropertyParserMatchers.PositionAreaMatch);
// clang-format off
export class PositionAreaRenderer extends PositionAreaRendererBase {
  // clang-format on
  static #active?: {
    editor: InlineEditor.PositionAreaEditor.PositionAreaEditor,
    propertyData: StylePropertyData,
    edit: (value: string) => void,
    key?: string,
  };
  static readonly #EDITABLE_PROPERTIES: readonly string[] = ['align-self', 'justify-self'];
  readonly #propertyData: StylePropertyData|null;
  readonly #stylesContainer: StylesContainer;
  constructor(stylesContainer: StylesContainer, propertyData: StylePropertyData|null) {
    super();
    this.#propertyData = propertyData;
    this.#stylesContainer = stylesContainer;
  }

  override render(match: SDK.CSSPropertyParserMatchers.PositionAreaMatch, context: RenderingContext): LitTemplate {
    const children = Renderer.render(ASTUtils.siblings(ASTUtils.declValue(match.node)), context);
    // The text of the match is the value as authored, which may contain comments or var()s that resolve to the area.
    if (!this.#propertyData?.editable() ||
        !InlineEditor.PositionAreaEditor.parsePositionArea(context.matchedResult.getComputedPropertyValueText())) {
      return html`${children}`;
    }

    const section = this.#propertyData.section();
    const key = section ? `${section.getSectionIdx()}_${section.nextEditorTriggerButtonIdx++}` : undefined;

    let button: Element|undefined;
    const edit = (value: string): void => {
      button?.dispatchEvent(new ValueEditEvent(value));
      context.recordEdit(match, value);
    };
    const propertyData = this.#propertyData;
    const popoverHelper = this.#stylesContainer.swatchPopoverHelper();
    const isActive =
        Boolean(PositionAreaRenderer.#active && popoverHelper.isShowing(PositionAreaRenderer.#active.editor) &&
                key !== undefined && PositionAreaRenderer.#active.key === key);
    if (isActive && PositionAreaRenderer.#active) {
      propertyData.carryOverCommittedProperty(PositionAreaRenderer.#active.propertyData);
      PositionAreaRenderer.#active.propertyData = propertyData;
      PositionAreaRenderer.#active.edit = edit;
    }
    const onClick = (event: Event): void => {
      event.consume(true);
      if (popoverHelper.isShowing() || !button) {
        popoverHelper.hide(true);
        return;
      }
      const editor = new InlineEditor.PositionAreaEditor.PositionAreaEditor();
      const active = {editor, key, propertyData, edit};
      PositionAreaRenderer.#active = active;
      const valueText = context.edits?.getEdit(match) ?? context.matchedResult.getComputedPropertyValueText();
      editor.area = InlineEditor.PositionAreaEditor.parsePositionArea(valueText) ?? undefined;

      const initialProperties = new Map<string, {value: string, section: StylePropertiesSection}>();
      for (const propertyName of PositionAreaRenderer.#EDITABLE_PROPERTIES) {
        const target = findSiblingProperty(this.#stylesContainer, active.propertyData, propertyName);
        if (target) {
          initialProperties.set(propertyName, {
            value: target.property.value,
            section: target.section(),
          });
        }
      }
      const updateProperty = (propertyName: string, computedStyle: Map<string, string>|null): void => {
        const matchedStyles = active.propertyData.matchedStyles();
        const resolved = matchedStyles.resolveProperty(propertyName, active.propertyData.property.ownerStyle);
        const authored = resolved && !resolved.ownerStyle.parentRule?.isUserAgent() ? resolved.value : undefined;
        const computed = computedStyle?.get(propertyName);
        editor.setProperty(propertyName, authored, computed);
      };

      const updateEditorProperties = async(): Promise<void> => {
        active.propertyData.matchedStyles().resetActiveProperties();
        updateProperty('align-self', active.propertyData.getComputedStyles());
        updateProperty('justify-self', active.propertyData.getComputedStyles());
        const computedStyle = await this.#stylesContainer.computedStyleModel().fetchComputedStyle();
        updateProperty('align-self', computedStyle?.computedStyle ?? null);
        updateProperty('justify-self', computedStyle?.computedStyle ?? null);
      };
      void updateEditorProperties();
      const onPositionAreaChanged =
          (changeEvent: Common.EventTarget.EventTargetEvent<InlineEditor.PositionAreaEditor.Area>): void => {
            const area = InlineEditor.PositionAreaEditor.stringifyPositionArea(changeEvent.data);
            active.edit(area);
            void active.propertyData.applyStyleText(active.propertyData.renderedPropertyText(), false);
          };
      const onPropertyChanged =
          async(changeEvent: Common.EventTarget.EventTargetEvent<InlineEditor.PositionAreaEditor.PropertyChangeEvent>):
              Promise<void> => {
                const {propertyName, value} = changeEvent.data;
                await active.propertyData.setSiblingProperty(propertyName, value);
                await updateEditorProperties();
              };
      editor.addEventListener(InlineEditor.PositionAreaEditor.Events.POSITION_AREA_CHANGED, onPositionAreaChanged);
      editor.addEventListener(InlineEditor.PositionAreaEditor.Events.PROPERTY_CHANGED, onPropertyChanged);

      const scrollerElement = button.enclosingNodeOrSelfWithClass('style-panes-wrapper');
      const onScroll = (): void => {
        popoverHelper.hide(true);
      };
      if (scrollerElement) {
        scrollerElement.addEventListener('scroll', onScroll, false);
      }

      const originalPropertyText = propertyData.property.propertyText;
      this.#stylesContainer.setActiveProperty(propertyData);
      this.#stylesContainer.setEditingStyle(true);

      popoverHelper.show(editor, button, commitEdit => {
        if (scrollerElement) {
          scrollerElement.removeEventListener('scroll', onScroll, false);
        }
        editor.removeEventListener(InlineEditor.PositionAreaEditor.Events.POSITION_AREA_CHANGED, onPositionAreaChanged);
        editor.removeEventListener(InlineEditor.PositionAreaEditor.Events.PROPERTY_CHANGED, onPropertyChanged);
        const propertyText = commitEdit ? active.propertyData.renderedPropertyText() : originalPropertyText || '';
        void active.propertyData.applyStyleText(propertyText, true);
        const node = this.#stylesContainer.node() ?? active.propertyData.matchedStyles().node();
        for (const propertyName of PositionAreaRenderer.#EDITABLE_PROPERTIES) {
          const originalTarget = initialProperties.get(propertyName);
          const targetSection = originalTarget?.section ?? active.propertyData.section();
          const target = targetSection.findProperty(propertyName);
          const oldValue = originalTarget?.value ?? '';
          const newValue = target?.property.value ?? '';
          const ruleHeader = targetSection.headerText();
          Elements.StyleChanges.trackStylePropertyEdit(this.#stylesContainer.changeTracker, node, {
            ruleHeader,
            oldName: oldValue ? propertyName : '',
            oldValue,
            newName: newValue ? propertyName : '',
            newValue,
          });
        }
        if (PositionAreaRenderer.#active === active) {
          PositionAreaRenderer.#active = undefined;
        }
        this.#stylesContainer.setEditingStyle(false);
      });
    };

    // clang-format off
    return html`<devtools-widget ${widget(EditableContent)}><devtools-icon
      ${ref(e => {
        button = e;
        if (e && isActive) {
          popoverHelper.setAnchorElement(e);
        }
      })}
      slot="icon"
      name="grid-on"
      class="position-area-swatch-icon"
      title=${i18nString(UIStrings.positionAreaEditorButton)}
      role="button"
      tabindex="-1"
      jslog=${VisualLogging.showStyleEditor().track({click: true}).context('position-area')}
      @click=${onClick}
      @mousedown=${(event: Event) => event.consume()}
      @mouseup=${(event: Event) => event.consume()}
    ></devtools-icon>${children}</devtools-widget>`;
    // clang-format on
  }
}

const PositionTryRendererBase: RendererBase<SDK.CSSPropertyParserMatchers.PositionTryMatch> =
    rendererBase(SDK.CSSPropertyParserMatchers.PositionTryMatch);
// clang-format off
export class PositionTryRenderer extends PositionTryRendererBase {
  readonly #matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles;
  readonly #propertyData: StylePropertyData|null;
  // clang-format on

  constructor(matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles, propertyData: StylePropertyData|null) {
    super();
    this.#matchedStyles = matchedStyles;
    this.#propertyData = propertyData;
  }

  override render(match: SDK.CSSPropertyParserMatchers.PositionTryMatch, context: RenderingContext): LitTemplate {
    const content: LitTemplate[] = [];
    if (match.preamble.length > 0) {
      content.push(Renderer.render(match.preamble, context));
    }
    const node = this.#propertyData ? this.#matchedStyles.nodeForStyle(this.#propertyData.property.ownerStyle) :
                                      this.#matchedStyles.node();
    const fallbackLabels: string[] = [];
    for (const [i, fallback] of match.fallbacks.entries()) {
      const important = fallback.find(node => node.name === 'Important');
      const classes = classMap({
        'inactive-value': !this.#propertyData?.inherited() && node === this.#matchedStyles.node() &&
            i !== this.#matchedStyles.activePositionFallbackIndex(),
      });
      content.push(html`<span class=${classes}>${i > 0 ? ', ' : nothing}${
          Renderer.render(fallback.filter(node => node.name !== 'Important'), context)}</span>`);
      if (important) {
        content.push(html` ${Renderer.render(important, context)}`);
      }
      fallbackLabels.push(
          context.matchedResult.getComputedTextRange(fallback[0], fallback[fallback.length - 1]).trim());
    }
    if (!this.#propertyData || this.#propertyData.overloaded() || this.#propertyData.inherited() ||
        !this.#propertyData.property.activeInStyle() || !node) {
      return html`${content}`;
    }
    const cssModel = this.#matchedStyles.cssModel();
    const forcedIndex = cssModel.forcedPositionTryOption(node);
    const isForced = forcedIndex !== undefined;

    // clang-format off
    return html`<devtools-icon
      name=${isForced ? 'layers-filled' : 'layers'}
      class=${isForced ? 'position-try-swatch-icon toggled' : 'position-try-swatch-icon'}
      title=${i18nString(UIStrings.positionTrySwatchButton)}
      role=button
      tabindex=-1
      jslog=${VisualLogging.dropDown('position-try').track({click: true})}
      @click=${(event: MouseEvent) => {
        event.consume(true);
        const currentForced = cssModel.forcedPositionTryOption(node);
        const contextMenu = new UI.ContextMenu.ContextMenu(event);
        contextMenu.defaultSection().appendCheckboxItem(i18nString(UIStrings.defaultPositionTryOption), () => {
          cssModel.forcePositionTryOption(node, undefined);
        }, {checked: currentForced === undefined, jslogContext: 'default'});
        contextMenu.defaultSection().appendCheckboxItem(i18nString(UIStrings.basePositionTryOption), () => {
          cssModel.forcePositionTryOption(node, 0);
        }, {checked: currentForced === 0, jslogContext: 'base'});
        contextMenu.defaultSection().appendSeparator();
        for (const [i, label] of fallbackLabels.entries()) {
          const optionIndex = i + 1;
          contextMenu.defaultSection().appendCheckboxItem(label, () => {
            cssModel.forcePositionTryOption(node, optionIndex);
          }, {checked: currentForced === optionIndex, jslogContext: 'position-try-option'});
        }
        void contextMenu.show();
      }}
      @mousedown=${(event: Event) => {
        event.consume();
      }}
      @mouseup=${(event: Event) => {
        event.consume();
      }}></devtools-icon>${content}`;
    // clang-format on
  }
}

// Returns an id for <devtools-tooltips> that's stable across re-rendering of property values but unique across
// sections and across switches between different nodes.
function getTooltipId(propertyData: StylePropertyData|null, key: string): string|undefined;
function getTooltipId(tooltipIdFactory: Tooltips.Tooltip.IdFactory, key: string, property: SDK.CSSProperty.CSSProperty,
                      shorthandName?: string): string;
function getTooltipId(tooltipIdFactoryOrPropertyData: Tooltips.Tooltip.IdFactory|StylePropertyData|null, key: string,
                      property?: SDK.CSSProperty.CSSProperty, shorthandName?: string): string|undefined {
  if (!tooltipIdFactoryOrPropertyData) {
    return undefined;
  }
  if (!(tooltipIdFactoryOrPropertyData instanceof Tooltips.Tooltip.IdFactory)) {
    const propertyData = tooltipIdFactoryOrPropertyData;
    return getTooltipId(propertyData.tooltipIdFactory, key, propertyData.property,
                        propertyData.parentShorthand()?.property.name);
  }

  if (!property) {
    return undefined;
  }

  // Longhands expanded from a shorthand also count preceding occurrences of the shorthand.
  const propertyNameForCounting = shorthandName ?? property.name;
  const allProperties = property.ownerStyle.allProperties();
  const indexInStyle = allProperties.indexOf(property);
  if (indexInStyle === -1) {
    return tooltipIdFactoryOrPropertyData.keyed(key, 'stale', property.index);
  }
  const propertyCount = allProperties.reduce<number>(
      (value, other, index) =>
          index < indexInStyle && (other.name === property.name || other.name === propertyNameForCounting) ? value + 1 :
                                                                                                             value,
      0);
  return tooltipIdFactoryOrPropertyData.keyed(key, propertyCount);
}

function getInvalidPropertyMessage(property: SDK.CSSProperty.CSSProperty): Platform.UIString.LocalizedString {
  return SDK.CSSMetadata.cssMetadata().isCSSPropertyName(property.name) ? i18nString(UIStrings.invalidPropertyValue) :
                                                                          i18nString(UIStrings.unknownPropertyName);
}
function getLinkableFunction(functionName: string, matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles,
                             property: SDK.CSSProperty.CSSProperty, stylesContainer: StylesContainer): LitTemplate {
  const {registeredFunction, treeScopeDistance} = matchedStyles.getRegisteredFunction(functionName, property);
  const isDefined = Boolean(registeredFunction);
  return ElementsComponents.LinkSwatch.renderLinkSwatch({
    jslogContext: 'css-function',
    text: functionName,
    title: isDefined ? undefined : i18nString(UIStrings.sIsNotDefined, {PH1: functionName}),
    isDefined,
    onLinkActivate: (): void => {
      if (!registeredFunction) {
        return;
      }
      stylesContainer.jumpToFunctionDefinition(registeredFunction, treeScopeDistance);
    },
  });
}

function getTracingTooltip(
    functionName: string, node: CodeMirror.SyntaxNode, matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles,
    computedStyles: Map<string, string>, computedStyleExtraFields: Protocol.CSS.ComputedStyleExtraFields|null,
    context: RenderingContext, stylesContainer: StylesContainer, tooltipIdFactory: Tooltips.Tooltip.IdFactory,
    styleProperty: SDK.CSSProperty.CSSProperty, shorthandName: string|undefined): TemplateResult {
  if (context.tracing || !context.property) {
    return html`${functionName}`;
  }
  const text = context.ast.text(node);
  const expandPercentagesInShorthands = context.matchedResult.getLonghandValuesCount() > 1;
  const shorthandPositionOffset = context.matchedResult.getComputedLonghandName(node);
  const {property} = context;
  const tooltipId = getTooltipId(tooltipIdFactory, `${functionName}-trace`, styleProperty, shorthandName);
  // clang-format off
    return html`
        <span tabIndex=-1 class=tracing-anchor aria-details=${tooltipId}>${functionName.startsWith('--')
          ? getLinkableFunction(functionName, matchedStyles, context.property, stylesContainer)
          : functionName}</span>
        <devtools-tooltip
            id=${tooltipId}
            use-hotkey
            variant=rich
            jslogContext=elements.css-value-trace
            @beforetoggle=${function(this: Tooltips.Tooltip.Tooltip, e: ToggleEvent) {
              if (e.newState === 'open') {
                void (this.querySelector('devtools-widget') as UI.Widget.WidgetElement<CSSValueTraceView>| null)
                  ?.getWidget()
                  ?.showTrace(
                    property, text, matchedStyles, computedStyles,
                    getPropertyRenderers(property.name,
                      property.ownerStyle, stylesContainer, matchedStyles, null, computedStyles, computedStyleExtraFields),
                    expandPercentagesInShorthands, shorthandPositionOffset, this.openedViaHotkey);
              }
            }}
            @toggle=${function(this: Tooltips.Tooltip.Tooltip, e: ToggleEvent) {
              if (e.newState !== 'open') {
                (this.querySelector('devtools-widget') as UI.Widget.WidgetElement<CSSValueTraceView>| null)
                  ?.getWidget()
                  ?.resetPendingFocus();
              }
            }}>
          <devtools-widget
            @keydown=${(e: KeyboardEvent) => {
              const maybeTooltip = (e.target as Element).parentElement ;
              if (!(maybeTooltip instanceof Tooltips.Tooltip.Tooltip)) {
                return;
              }
              if (e.key === 'Escape' || (e.altKey && e.key === 'ArrowDown')){
                maybeTooltip.hideTooltip();
                maybeTooltip.anchor?.focus();
                e.consume(true);
              }
            }}
            ${widget(CSSValueTraceView)}>
          </devtools-widget>
        </devtools-tooltip>`;
  // clang-format on
}
export function getPropertyRenderers(
    propertyName: string, style: SDK.CSSStyleDeclaration.CSSStyleDeclaration, stylesContainer: StylesContainer,
    matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles, propertyData: StylePropertyData|null,
    computedStyles: Map<string, string>, computedStyleExtraFields: Protocol.CSS.ComputedStyleExtraFields|null):
    Array<MatchRenderer<SDK.CSSPropertyParser.Match>> {
  return [
    new VariableRenderer(stylesContainer, propertyData, matchedStyles, computedStyles, computedStyleExtraFields),
    new VariableNameRenderer(stylesContainer, propertyData, matchedStyles),
    new ColorRenderer(stylesContainer, propertyData),
    new ColorMixRenderer(stylesContainer, matchedStyles, computedStyles, computedStyleExtraFields, propertyData),
    new ContrastColorRenderer(stylesContainer, propertyData),
    new URLRenderer(style.parentRule, stylesContainer.node()),
    new AngleRenderer(propertyData),
    new LinkableNameRenderer(matchedStyles, stylesContainer),
    new BezierRenderer(propertyData),
    new StringRenderer(),
    new ShadowRenderer(propertyData),
    new CSSWideKeywordRenderer(stylesContainer, propertyData),
    new LightDarkColorRenderer(stylesContainer, matchedStyles, propertyData),
    new GridTemplateRenderer(),
    new AnchorFunctionRenderer(stylesContainer),
    new PositionAnchorRenderer(stylesContainer),
    new FlexGridRenderer(stylesContainer, propertyData),
    new PositionAreaRenderer(stylesContainer, propertyData),
    new EnvFunctionRenderer(propertyData, matchedStyles, computedStyles, computedStyleExtraFields),
    new PositionTryRenderer(matchedStyles, propertyData),
    new LengthRenderer(stylesContainer, propertyName, propertyData),
    new MathFunctionRenderer(stylesContainer, matchedStyles, computedStyles, computedStyleExtraFields, propertyName,
                             propertyData),
    new CustomFunctionRenderer(stylesContainer, matchedStyles, computedStyles, computedStyleExtraFields, propertyName,
                               propertyData),
    new AutoBaseRenderer(computedStyles, computedStyleExtraFields),
    new BinOpRenderer(),
    new RelativeColorChannelRenderer(propertyData),
    new AttributeRenderer(stylesContainer, propertyData, matchedStyles, computedStyles, computedStyleExtraFields),
  ];
}

function exclamationMarkTemplate(
    propertyData: StylePropertyData,
    details: ElementsComponents.CSSVariableValueView.RegisteredPropertyDetails|null): LitTemplate {
  const tooltipId = details ? getTooltipId(propertyData.tooltipIdFactory, 'property-warning', propertyData.property,
                                           propertyData.parentShorthand()?.property.name) :
                              undefined;
  // clang-format off
  return html`<span><span
      class="exclamation-mark"
      tabindex="-1"
      title=${ifDefined(details ? undefined : getInvalidPropertyMessage(propertyData.property))}
      aria-details=${ifDefined(tooltipId)}></span>${details && tooltipId ? html`<devtools-tooltip
        id=${tooltipId}
        variant="rich"
        jslogContext="elements.invalid-property-decl-popover">${
          widget(ElementsComponents.CSSVariableValueView.CSSVariableParserError, {details})
        }</devtools-tooltip>` : nothing}</span>`;
  // clang-format on
}

function authoringHintTemplate(propertyData: StylePropertyData, hint: Hint): LitTemplate {
  const tooltipId = getTooltipId(propertyData.tooltipIdFactory, 'css-hint', propertyData.property,
                                 propertyData.parentShorthand()?.property.name);
  // clang-format off
  return html`<span class="hint-wrapper"><devtools-icon
      name="info"
      class="hint small"
      tabindex="-1"
      aria-details=${tooltipId}></devtools-icon></span><devtools-tooltip
      id=${tooltipId}
      variant="rich"
      padding="large"
      jslogContext="elements.css-hint">${
        widget(ElementsComponents.CSSHintDetailsView.CSSHintDetailsView, {authoringHint: hint})
      }</devtools-tooltip>`;
  // clang-format on
}

function animationOverrideHintTemplate(propertyData: StylePropertyData): LitTemplate {
  const tooltipId = getTooltipId(propertyData.tooltipIdFactory, 'animation-override-hint', propertyData.property,
                                 propertyData.parentShorthand()?.property.name);
  // clang-format off
  return html`<span class="animation-override-hint-wrapper hint-wrapper"><devtools-icon
      name="info"
      class="hint small"
      tabindex="-1"
      aria-details=${tooltipId}></devtools-icon></span><devtools-tooltip
      id=${tooltipId}
      variant="rich"
      padding="large"
      jslogContext="elements.css-animation-hint"><div class="animation-override-hint">${
        i18nTemplate(UIStrings.overriddenByAnimation, {PH1: html`<devtools-link
          jslogContext="open-in-animations-panel"
          @click=${(event: Event) => {
            event.preventDefault();
            void UI.ViewManager.ViewManager.instance().showView('animations');
          }}>${i18nString(UIStrings.openAnimationsPanel)}</devtools-link>`})}</div></devtools-tooltip>`;
  // clang-format on
}

export class StylePropertyTreeElement extends UI.TreeOutline.TreeElement implements StylePropertyData {
  private readonly style: SDK.CSSStyleDeclaration.CSSStyleDeclaration;
  #matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles;
  property: SDK.CSSProperty.CSSProperty;
  readonly #inherited: boolean;
  #overloaded: boolean;
  #stylesContainer: StylesContainer;
  #parentSection: StylePropertiesSection;
  isShorthand: boolean;
  private readonly applyStyleThrottler = new Common.Throttler.Throttler(0);
  private newProperty: boolean;
  private expandedDueToFilter = false;
  valueElement: HTMLElement|null = null;
  nameElement: HTMLElement|null = null;
  private expandElement: Icon|null = null;
  private originalPropertyText = '';
  private hasBeenEditedIncrementally = false;
  private prompt: CSSPropertyPrompt|null = null;
  private lastComputedValue: string|null = null;
  private computedStyles: Map<string, string>|null = null;
  private parentsComputedStyles: Map<string, string>|null = null;
  private computedStyleExtraFields: Protocol.CSS.ComputedStyleExtraFields|null = null;
  private contextForTest!: Context|undefined;
  #gridNames: Set<string>|undefined = undefined;
  readonly #styleTooltipIdFactory: Tooltips.Tooltip.IdFactory;
  readonly tooltipIdFactory: Tooltips.Tooltip.IdFactory;
  // The changes that renderers made to the text of the value since it was rendered. Only available if the value was
  // parsed.
  #edits: ValueUpdateTracking|undefined;
  // Stores the last committed property so incremental live previews and
  // in-place mutations of `this.property` don't overwrite the baseline for change tracking.
  #lastCommittedProperty: {readonly name: string, readonly value: string};

  #lazyRender?: boolean;

  constructor(
      {
        stylesContainer,
        section,
        matchedStyles,
        property,
        isShorthand,
        inherited,
        overloaded,
        newProperty,
        styleTooltipIdFactory,
      }: StylePropertyTreeElementParams,
  ) {
    // Pass an empty title, the title gets made later in onattach.
    const jslogContext = property.name.startsWith('--') ? 'custom-property' : property.name;
    super('', isShorthand, jslogContext);
    this.style = property.ownerStyle;
    this.#matchedStyles = matchedStyles;
    this.property = property;
    this.#inherited = inherited;
    this.#overloaded = overloaded;
    this.selectable = false;
    this.#stylesContainer = stylesContainer;
    this.#parentSection = section;
    this.#styleTooltipIdFactory = styleTooltipIdFactory ?? section.sectionTooltipIdFactory;
    this.tooltipIdFactory = this.#styleTooltipIdFactory.subfactory('swatch-tooltip', this.name);
    this.isShorthand = isShorthand;
    this.newProperty = newProperty;
    this.#lastCommittedProperty = {
      name: property.name,
      value: property.value,
    };
    this.#lazyRender = !this.newProperty && stylesContainer.shouldRenderLazily();
    if (this.newProperty) {
      this.listItemElement.textContent = '';
    }

    this.property.addEventListener(SDK.CSSProperty.Events.LOCAL_VALUE_UPDATED, this.updateTitle, this);
  }

  override onunbind(): void {
    this.#stylesContainer.untrackForLazyRendering(this.listItemElement);
    this.#lazyRender = false;
    this.property.removeEventListener(SDK.CSSProperty.Events.LOCAL_VALUE_UPDATED, this.updateTitle, this);
    super.onunbind();
  }

  get lastCommittedProperty(): {readonly name: string, readonly value: string} {
    return this.#lastCommittedProperty;
  }

  carryOverCommittedProperty(previous: StylePropertyData): void {
    this.#lastCommittedProperty = previous.lastCommittedProperty;
  }

  async setSiblingProperty(propertyName: string, value?: string): Promise<void> {
    let target = findSiblingProperty(this.#stylesContainer, this, propertyName);
    if (value) {
      if (!target) {
        target = this.#parentSection.addNewBlankProperty();
        target.property.name = propertyName;
      }
      target.property.value = value;
      target.updateTitle();
      await target.applyStyleText(target.renderedPropertyText(), false);
      this.#stylesContainer.refreshUpdate(target.section(), target, true);
    } else if (target) {
      await target.applyStyleText('', false);
      this.#stylesContainer.refreshUpdate(target.section(), target, true);
    }
  }

  async gridNames(): Promise<Set<string>> {
    if (!SDK.CSSMetadata.cssMetadata().isGridNameAwareProperty(this.name)) {
      return new Set();
    }
    for (let node = this.#stylesContainer.node()?.parentNode; node; node = node?.parentNode) {
      const style = await this.#stylesContainer.cssModel()?.getComputedStyle(node.id);
      const display = style?.get('display');
      const isGrid = display === 'grid' || display === 'inline-grid';
      if (!isGrid) {
        continue;
      }
      const getNames = (propertyName: string, predicate: (node: CodeMirror.SyntaxNode) => boolean): string[] => {
        const propertyValue = style?.get(propertyName);
        if (!propertyValue) {
          return [];
        }
        const ast = SDK.CSSPropertyParser.tokenizeDeclaration(propertyName, propertyValue);
        if (!ast) {
          return [];
        }
        return SDK.CSSPropertyParser.TreeSearch.findAll(ast, predicate).map(node => ast.text(node));
      };
      if (SDK.CSSMetadata.cssMetadata().isGridAreaNameAwareProperty(this.name)) {
        return new Set(
            getNames('grid-template-areas', node => node.name === 'StringLiteral')
                ?.flatMap(row => row.substring(1, row.length - 1).split(/\s+/).filter(cell => !cell.match(/^\.*$/))));
      }
      if (SDK.CSSMetadata.cssMetadata().isGridColumnNameAwareProperty(this.name)) {
        return new Set(getNames('grid-template-columns',
                                node => node.name === 'ValueName' && node.parent?.name === 'BracketedValue'));
      }
      return new Set(
          getNames('grid-template-rows', node => node.name === 'ValueName' && node.parent?.name === 'BracketedValue'));
    }
    return new Set();
  }

  matchedStyles(): SDK.CSSMatchedStyles.CSSMatchedStyles {
    return this.#matchedStyles;
  }

  getLonghand(): StylePropertyTreeElement|null {
    return this.parent instanceof StylePropertyTreeElement && this.parent.isShorthand ? this.parent : null;
  }

  parentShorthand(): StylePropertyData|null {
    return this.getLonghand();
  }

  editable(): boolean {
    const hasSourceData = Boolean(this.style.styleSheetId && this.style.range);
    return !this.getLonghand() && hasSourceData;
  }

  inherited(): boolean {
    return this.#inherited;
  }

  overloaded(): boolean {
    return this.#overloaded;
  }

  setOverloaded(x: boolean): void {
    if (x === this.#overloaded) {
      return;
    }
    this.#overloaded = x;
    this.updateState();
  }

  setComputedStyles(computedStyles: Map<string, string>|null): void {
    this.computedStyles = computedStyles;
  }

  getComputedStyle(property: string): string|null {
    return this.computedStyles?.get(property) ?? null;
  }

  getComputedStyles(): Map<string, string>|null {
    return this.computedStyles;
  }

  setComputedStyleExtraFields(computedStyleExtraFields: Protocol.CSS.ComputedStyleExtraFields|null): void {
    this.computedStyleExtraFields = computedStyleExtraFields;
  }

  getComputedStyleExtraFields(): Protocol.CSS.ComputedStyleExtraFields|null {
    return this.computedStyleExtraFields;
  }

  setParentsComputedStyles(parentsComputedStyles: Map<string, string>|null): void {
    this.parentsComputedStyles = parentsComputedStyles;
  }

  get name(): string {
    return this.property.name;
  }

  get value(): string {
    return this.property.value;
  }

  updateFilter(): boolean {
    const regex = this.#stylesContainer.filterRegex();
    const matches = regex !== null && (regex.test(this.property.name) || regex.test(this.property.value));
    this.listItemElement.classList.toggle('filter-match', matches);

    void this.onpopulate();
    let hasMatchingChildren = false;

    for (let i = 0; i < this.childCount(); ++i) {
      const child = (this.childAt(i) as StylePropertyTreeElement | null);
      if (!child || (child && !child.updateFilter())) {
        continue;
      }
      hasMatchingChildren = true;
    }

    if (!regex) {
      if (this.expandedDueToFilter) {
        this.collapse();
      }
      this.expandedDueToFilter = false;
    } else if (hasMatchingChildren && !this.expanded) {
      this.expand();
      this.expandedDueToFilter = true;
    } else if (!hasMatchingChildren && this.expanded && this.expandedDueToFilter) {
      this.collapse();
      this.expandedDueToFilter = false;
    }
    return matches;
  }

  // The text of the property, including the edits that renderers recorded for its value, e.g. when the user picks a
  // color.
  renderedPropertyText(): string {
    return `${this.name}: ${this.#edits?.valueText() ?? this.property.value}`;
  }

  private updateState(): void {
    if (!this.listItemElement) {
      return;
    }

    if (this.style.isPropertyImplicit(this.name)) {
      this.listItemElement.classList.add('implicit');
    } else {
      this.listItemElement.classList.remove('implicit');
    }

    const hasIgnorableError = !this.property.parsedOk && this.property.ignoreErrors();
    if (hasIgnorableError) {
      this.listItemElement.classList.add('has-ignorable-error');
    } else {
      this.listItemElement.classList.remove('has-ignorable-error');
    }

    if (this.inherited()) {
      this.listItemElement.classList.add('inherited');
    } else {
      this.listItemElement.classList.remove('inherited');
    }

    if (this.overloaded()) {
      this.listItemElement.classList.add('overloaded');
    } else {
      this.listItemElement.classList.remove('overloaded');
    }

    if (this.property.disabled) {
      this.listItemElement.classList.add('disabled');
    } else {
      this.listItemElement.classList.remove('disabled');
    }
  }

  node(): SDK.DOMModel.DOMNode|null {
    return this.#stylesContainer.node();
  }

  stylesContainer(): StylesContainer {
    return this.#stylesContainer;
  }

  section(): StylePropertiesSection {
    return this.#parentSection;
  }

  private updatePane(): void {
    this.#parentSection.refreshUpdate(this);
  }

  private async toggleDisabled(disabled: boolean): Promise<void> {
    const oldStyleRange = this.style.range;
    if (!oldStyleRange) {
      return;
    }

    this.#stylesContainer.setUserOperation(true);
    this.#stylesContainer.suppressResets();
    const success = await this.property.setDisabled(disabled);
    this.#stylesContainer.setUserOperation(false);

    if (!success) {
      return;
    }
    Elements.StyleChanges.trackStylePropertyToggle(
        this.#stylesContainer.changeTracker,
        this.#stylesContainer.node() ?? this.#matchedStyles.node(),
        {
          ruleHeader: this.#parentSection.headerText(),
          name: this.property.name,
          value: this.property.value,
          disabled,
        },
    );
    this.#matchedStyles.resetActiveProperties();
    this.updatePane();
    this.styleTextAppliedForTest();
  }

  async #getLonghandProperties(): Promise<SDK.CSSProperty.CSSProperty[]> {
    const staticLonghandProperties = this.property.getLonghandProperties();

    if (staticLonghandProperties.some(property => property.value !== '')) {
      return staticLonghandProperties;
    }

    const parsedProperty = this.#computeCSSExpression(this.style, this.property.value);
    if (!parsedProperty || parsedProperty === this.property.value) {
      return staticLonghandProperties;
    }

    const parsedLonghands = await this.#stylesContainer.cssModel()?.agent.invoke_getLonghandProperties(
        {shorthandName: this.property.name, value: parsedProperty});
    if (!parsedLonghands || parsedLonghands.getError()) {
      return staticLonghandProperties;
    }

    return parsedLonghands.longhandProperties.map(p => SDK.CSSProperty.CSSProperty.parsePayload(this.style, -1, p));
  }

  override async onpopulate(): Promise<void> {
    if (!this.#gridNames) {
      this.#gridNames = await this.gridNames();
    }

    // Only populate once and if this property is a shorthand.
    if (this.childCount() || !this.isShorthand) {
      return;
    }

    const longhandProperties = await this.#getLonghandProperties();
    const leadingProperties = this.style.leadingProperties();

    // Re-check child count to avoid any races of concurrent onpopulate calls
    if (this.childCount()) {
      return;
    }

    const indexInStyle = this.style.allProperties().indexOf(this.property);
    const ownIndex = indexInStyle !== -1 ? indexInStyle : this.property.index;
    const longhandTooltipIdFactory = this.#styleTooltipIdFactory.subfactory('longhand', ownIndex);
    for (const property of longhandProperties) {
      const name = property.name;
      let inherited = false;
      let overloaded = false;

      inherited = this.#parentSection.isPropertyInherited(name);
      overloaded = this.#matchedStyles.propertyState(property) === SDK.CSSMatchedStyles.PropertyState.OVERLOADED;

      const leadingProperty = leadingProperties.find(property => property.name === name && property.activeInStyle());
      if (leadingProperty) {
        overloaded = true;
      }

      const item = new StylePropertyTreeElement({
        stylesContainer: this.#stylesContainer,
        section: this.#parentSection,
        matchedStyles: this.#matchedStyles,
        property,
        isShorthand: false,
        inherited,
        overloaded,
        newProperty: false,
        styleTooltipIdFactory: longhandTooltipIdFactory,
      });
      item.setComputedStyles(this.computedStyles);
      item.setParentsComputedStyles(this.parentsComputedStyles);
      this.appendChild(item);
    }
  }

  override onattach(): void {
    if (this.#lazyRender) {
      this.nameElement = Renderer.renderNameElement(this.name);
      this.valueElement = Renderer.renderValueElement(this.property, null, []);

      // Add a placeholder to maintain alignment with eager rendering.
      if (this.parent?.root || !this.property.parsedOk) {
        const placeholder = document.createElement('span');
        placeholder.classList.add('enabled-button');
        this.listItemElement.appendChild(placeholder);
      }

      this.listItemElement.classList.toggle('inactive', !this.property.activeInStyle());
      this.listItemElement.appendChild(this.nameElement);
      this.listItemElement.createChild('span', 'styles-name-value-separator').textContent = ': ';
      this.listItemElement.appendChild(this.valueElement);
      this.listItemElement.createChild('span', 'styles-semicolon').textContent = ';';

      this.#stylesContainer.trackForLazyRendering(this.listItemElement, () => {
        this.#lazyRender = false;
        this.updateTitle();
      });
    } else {
      this.updateTitle();
    }

    this.listItemElement.addEventListener('mousedown', event => {
      if (event.button === 0) {
        parentMap.set(this.#stylesContainer, this);
      }
    }, false);
    this.listItemElement.addEventListener('mouseup', this.mouseUp.bind(this));
    this.listItemElement.addEventListener('click', event => {
      if (!event.target) {
        return;
      }

      const node = (event.target as HTMLElement);
      if (!node.hasSelection() && event.target !== this.listItemElement) {
        event.consume(true);
      }
    });

    // Copy context menu.
    this.listItemElement.addEventListener('contextmenu', this.handleCopyContextMenuEvent.bind(this));
  }

  override onexpand(): void {
    this.updateExpandElement();
  }

  override oncollapse(): void {
    this.updateExpandElement();
  }

  private updateExpandElement(): void {
    if (!this.expandElement) {
      return;
    }
    if (this.expanded) {
      this.expandElement.name = 'triangle-down';
    } else {
      this.expandElement.name = 'triangle-right';
    }
  }

  // Resolves a CSS expression to its computed value with `var()` and `attr()` calls updated.
  // Still returns the string even when a `var()` or `attr()` call is not resolved.
  #computeCSSExpression(style: SDK.CSSStyleDeclaration.CSSStyleDeclaration, text: string): string|null {
    const ast = SDK.CSSPropertyParser.tokenizeDeclaration('--unused', text);
    if (!ast) {
      return null;
    }

    const matching: SDK.CSSPropertyParser.BottomUpTreeMatching = SDK.CSSPropertyParser.BottomUpTreeMatching.walk(ast, [
      new SDK.CSSPropertyParserMatchers.VariableMatcher(this.#matchedStyles, style),
      new SDK.CSSPropertyParserMatchers.AttributeMatcher(this.#matchedStyles, style),
      new SDK.CSSPropertyParserMatchers.EnvFunctionMatcher(this.#matchedStyles),
    ]);

    const decl = SDK.CSSPropertyParser.ASTUtils.siblings(SDK.CSSPropertyParser.ASTUtils.declValue(matching.ast.tree));
    return decl.length > 0 ? matching.getComputedTextRange(decl[0], decl[decl.length - 1]) : '';
  }

  refreshIfComputedValueChanged(): void {
    this.#gridNames = undefined;
    const computedValue = this.#computeCSSExpression(this.property.ownerStyle, this.property.value);
    if (computedValue === this.lastComputedValue) {
      return;
    }
    this.lastComputedValue = computedValue;
    this.#updateTitle();
  }

  updateTitle(): void {
    this.lastComputedValue = this.#computeCSSExpression(this.property.ownerStyle, this.property.value);
    this.#updateTitle();
  }

  #updateTitle(): void {
    this.tooltipIdFactory.clearKeys();
    this.updateState();
    if (this.isExpandable()) {
      this.expandElement = createIcon('triangle-right', 'expand-icon');
      this.expandElement.setAttribute('jslog', `${VisualLogging.expand().track({click: true})}`);
    }

    const renderers = this.property.parsedOk ?
        getPropertyRenderers(this.name, this.style, this.#stylesContainer, this.#matchedStyles, this,
                             this.getComputedStyles() ?? new Map(), this.getComputedStyleExtraFields()) :
        [];

    this.listItemElement.removeChildren();
    // Detach the previous value widget synchronously (after disconnecting `valueElement` so `decrementWidgetCounter`
    // does not under-count live ancestors) so its pending update is canceled before the new widget renders (otherwise
    // it could still mutate shared state like `tooltipIdFactory` if an animation frame fires before the disconnect
    // timer). Obsolete once `#updateTitle` renders declaratively and reuses the widget across updates.
    const existingValueWidget = this.valueElement?.firstElementChild;
    if (existingValueWidget) {
      UI.Widget.Widget.get(existingValueWidget)?.detach(/* overrideHideOnDetach= */ true);
    }
    const matchedResult = this.property.parseValue(this.matchedStyles(), this.computedStyles);
    this.#edits = matchedResult ? new ValueUpdateTracking(matchedResult.ast) : undefined;
    this.valueElement =
        Renderer.renderValueElement(this.property, matchedResult, renderers, undefined, undefined, this.#edits);
    this.nameElement = Renderer.renderNameElement(this.name);

    if (!this.treeOutline) {
      return;
    }

    const indent = Common.Settings.Settings.instance().resolve(SDK.SDKSettings.textEditorIndentSettingDescriptor).get();
    UI.UIUtils.createTextChild(this.listItemElement.createChild('span', 'styles-clipboard-only'),
                               indent.repeat(this.section().nestingLevel + 1) + (this.property.disabled ? '/* ' : ''));
    this.listItemElement.appendChild(this.nameElement);

    if (this.property.name.startsWith('--') &&
        !(this.property.ownerStyle.parentRule instanceof SDK.CSSRule.CSSFunctionRule)) {
      const tooltipId =
          getTooltipId(this.tooltipIdFactory, 'custom-property-decl', this.property, this.getLonghand()?.name);
      this.nameElement.setAttribute('aria-details', tooltipId);
      const fragment = document.createDocumentFragment();
      // clang-format off
      // eslint-disable-next-line @devtools/no-lit-render-outside-of-view
      render(html`<devtools-tooltip
          id=${tooltipId}
          variant="rich"
          jslogContext="elements.css-var">${ifExpanded(() => html`${widget(
            ElementsComponents.CSSVariableValueView.CSSVariableValueView, {
              variableName: this.property.name,
              value: this.#matchedStyles.computeCSSVariable(this.style, this.property.name)?.value,
              details: this.#stylesContainer.getRegisteredPropertyDetails(this.matchedStyles(), this.property.name),
            })}`)}</devtools-tooltip>`, fragment);
      // clang-format on
      this.listItemElement.append(fragment);
    } else if (this.property.name && !this.property.name.startsWith('--') &&
               Common.Settings.Settings.instance()
                   .resolve(SettingsUI.ElementsSettings.showCSSPropertyDocumentationOnHoverSettingDescriptor)
                   .get()) {
      const tooltipId = getTooltipId(this.tooltipIdFactory, 'property-doc', this.property, this.getLonghand()?.name);
      this.nameElement.setAttribute('aria-details', tooltipId);
      const getCssProperty = (): ElementsComponents.CSSPropertyDocsView.CSSProperty|undefined => {
        if (!Common.Settings.Settings.instance()
                 .resolve(SettingsUI.ElementsSettings.showCSSPropertyDocumentationOnHoverSettingDescriptor)
                 .get()) {
          return undefined;
        }

        return this.#stylesContainer.webCustomData?.findCssProperty(this.name);
      };
      const fragment = document.createDocumentFragment();
      // clang-format off
      // eslint-disable-next-line @devtools/no-lit-render-outside-of-view
      render(html`<devtools-tooltip
          id=${tooltipId}
          variant="rich"
          padding="large"
          jslogContext="elements.css-property-doc"
          @beforetoggle=${(event: ToggleEvent) => {
            if (event.newState === 'open' && !getCssProperty()) {
          event.consume(true);
        }
          }}>${ifExpanded(() => {
            const cssProperty = getCssProperty();
            return cssProperty ?
                html`${widget(ElementsComponents.CSSPropertyDocsView.CSSPropertyDocsView, {cssProperty})}` :
                nothing;
          })}</devtools-tooltip>`, fragment);
      // clang-format on
      this.listItemElement.append(fragment);
    }

    if (this.valueElement) {
      const rootMatch = matchedResult?.getMatch(matchedResult.ast.tree);
      const lineBreakValue =
          rootMatch instanceof SDK.CSSPropertyParserMatchers.GridTemplateMatch && rootMatch.lines.length > 1;
      const separator = lineBreakValue ? ':' : ': ';
      this.listItemElement.createChild('span', 'styles-name-value-separator').textContent = separator;
      if (this.expandElement) {
        this.listItemElement.appendChild(this.expandElement);
        this.updateExpandElement();
      }
      this.listItemElement.appendChild(this.valueElement);
      const semicolon = this.listItemElement.createChild('span', 'styles-semicolon');
      semicolon.textContent = ';';
      semicolon.onmouseup = this.mouseUp.bind(this);
      if (this.property.disabled) {
        UI.UIUtils.createTextChild(this.listItemElement.createChild('span', 'styles-clipboard-only'), ' */');
      }
    }

    if (this.property.parsedOk) {
      this.updateAuthoringHint();
      this.updateAnimationOverrideHint();
    } else {
      // Avoid having longhands under an invalid shorthand.
      this.listItemElement.classList.add('not-parsed-ok');
      // Add a separate exclamation mark IMG element with a tooltip.
      this.listItemElement.insertBefore(
          this.createExclamationMark(
              this.property, this.#stylesContainer.getVariableParserError(this.matchedStyles(), this.property.name)),
          this.listItemElement.firstChild);

      // When the property is valid but the property value is invalid,
      // add line-through only to the property value.
      const invalidPropertyValue = SDK.CSSMetadata.cssMetadata().isCSSPropertyName(this.property.name);
      if (invalidPropertyValue) {
        this.listItemElement.classList.add('invalid-property-value');
      }
    }

    if (!this.property.activeInStyle()) {
      this.listItemElement.classList.add('inactive');
    }
    this.updateFilter();

    if (this.property.parsedOk && this.parent?.root) {
      const enabledCheckboxElement = document.createElement('input');
      enabledCheckboxElement.classList.add('enabled-button', 'small');
      enabledCheckboxElement.type = 'checkbox';
      enabledCheckboxElement.checked = !this.property.disabled;
      enabledCheckboxElement.setAttribute('jslog', `${VisualLogging.toggle().track({click: true})}`);
      enabledCheckboxElement.addEventListener('mousedown', event => event.consume(), false);
      enabledCheckboxElement.addEventListener('click', event => {
        void this.toggleDisabled(!this.property.disabled);
        event.consume();
      }, false);
      if (this.nameElement && this.valueElement) {
        UI.ARIAUtils.setLabel(enabledCheckboxElement, `${this.name} ${this.value}`);
      }
      this.listItemElement.insertBefore(enabledCheckboxElement, this.listItemElement.firstChild);
    }

    // The name and the value each start their own edit when the user presses Enter or Space on them.
    const valueElement = this.valueElement;
    const nameElement = this.nameElement;
    valueElement.addEventListener('keydown', event => {
      if (isStartEditingKey(valueElement, event)) {
        this.startEditingValue();
        event.consume(true);
      }
    });
    nameElement.addEventListener('keydown', event => {
      if (isStartEditingKey(nameElement, event)) {
        this.startEditingName();
        event.consume(true);
      }
    });

    function isStartEditingKey(element: HTMLElement, event: KeyboardEvent): boolean {
      if (UI.UIUtils.isBeingEdited(element)) {
        return false;
      }
      return !event.isComposing && Platform.KeyboardUtilities.isEnterOrSpaceKey(event);
    }
  }

  createExclamationMark(property: SDK.CSSProperty.CSSProperty,
                        details: ElementsComponents.CSSVariableValueView.RegisteredPropertyDetails|
                        null): DocumentFragment {
    const fragment = document.createDocumentFragment();
    // eslint-disable-next-line @devtools/no-lit-render-outside-of-view
    render(exclamationMarkTemplate(this, details), fragment);

    const invalidString = i18nString(
        UIStrings.invalidString, {PH1: getInvalidPropertyMessage(property), PH2: property.name, PH3: property.value});

    // Storing the invalidString for future screen reader support when editing the property
    property.setDisplayedStringForInvalidProperty(invalidString);

    return fragment;
  }

  updateAuthoringHint(): void {
    this.listItemElement.classList.remove('inactive-property');
    const existingElement = this.listItemElement.querySelector('.hint');
    if (existingElement) {
      existingElement?.closest('.hint-wrapper')?.remove();
    }
    const propertyName = this.property.name;

    if (!cssRuleValidatorsMap.has(propertyName)) {
      return;
    }

    // Different rules apply to SVG nodes altogether. We currently don't have SVG-specific hints.
    if (this.node()?.isSVGNode()) {
      return;
    }

    const cssModel = this.#stylesContainer.cssModel();
    const fontFaces = cssModel?.fontFaces() || [];

    const localName = this.node()?.localName();
    for (const validator of cssRuleValidatorsMap.get(propertyName) || []) {
      const hint = validator.getHint(propertyName, this.computedStyles || undefined,
                                     this.parentsComputedStyles || undefined, localName?.toLowerCase(), fontFaces);
      if (hint) {
        const fragment = document.createDocumentFragment();
        // eslint-disable-next-line @devtools/no-lit-render-outside-of-view
        render(authoringHintTemplate(this, hint), fragment);
        this.listItemElement.append(fragment);
        this.listItemElement.classList.add('inactive-property');
        break;
      }
    }
  }

  updateAnimationOverrideHint(): void {
    const existingElement = this.listItemElement.querySelector('.animation-override-hint-wrapper');
    if (existingElement) {
      existingElement?.remove();
    }

    if (!this.overriddenByAnimation() || UI.ViewManager.ViewManager.instance().isViewVisible('animations') ||
        !Common.Settings.Settings.instance()
             .resolve(SettingsUI.ElementsSettings.cssAnimationsOnlyWhenAnimationsTabOpenSettingDescriptor)
             .get()) {
      return;
    }

    const fragment = document.createDocumentFragment();
    // eslint-disable-next-line @devtools/no-lit-render-outside-of-view
    render(animationOverrideHintTemplate(this), fragment);
    this.listItemElement.append(fragment);
  }

  private overriddenByAnimation(): boolean {
    return this.#matchedStyles.isPropertyOverriddenByAnimation(this.property);
  }

  private mouseUp(event: MouseEvent): void {
    const activeTreeElement = parentMap.get(this.#stylesContainer);
    parentMap.delete(this.#stylesContainer);
    if (!activeTreeElement) {
      return;
    }
    if (this.listItemElement.hasSelection()) {
      return;
    }
    if (UI.UIUtils.isBeingEdited((event.target as Node))) {
      return;
    }
    if (event.composedPath()[0] instanceof HTMLButtonElement) {
      return;
    }

    event.consume(true);

    if (event.target === this.listItemElement) {
      return;
    }

    let selectedElement = event.target as Element;
    if (UI.KeyboardShortcut.KeyboardShortcut.eventHasCtrlEquivalentKey(event) && this.#parentSection.navigable) {
      this.navigateToSource(selectedElement);
      return;
    }

    if (this.expandElement && selectedElement === this.expandElement) {
      return;
    }

    if (!this.#parentSection.editable) {
      return;
    }

    selectedElement = selectedElement.enclosingNodeOrSelfWithClass('webkit-css-property') ||
        selectedElement.enclosingNodeOrSelfWithClass('value') ||
        selectedElement.enclosingNodeOrSelfWithClass('styles-semicolon');
    if (!selectedElement || selectedElement === this.nameElement) {
      VisualLogging.logClick(this.nameElement as Element, event);
      this.startEditingName();
    } else {
      VisualLogging.logClick(this.valueElement as Element, event);
      this.startEditingValue();
    }
  }

  private handleContextMenuEvent(context: Context, event: Event): void {
    const contextMenu = new UI.ContextMenu.ContextMenu(event);
    if (this.property.parsedOk && this.parent?.root) {
      const sectionIndex = this.#stylesContainer.focusedSectionIndex();
      contextMenu.defaultSection().appendCheckboxItem(
          i18nString(UIStrings.togglePropertyAndContinueEditing), async () => {
            if (this.treeOutline) {
              const propertyIndex = this.treeOutline.rootElement().indexOfChild(this);
              // order matters here: this.editingCancelled may invalidate this.treeOutline.
              this.editingCancelled(context);
              await this.toggleDisabled(!this.property.disabled);
              event.consume();
              this.#stylesContainer.continueEditingElement(sectionIndex, propertyIndex);
            }
          }, {checked: !this.property.disabled, jslogContext: 'toggle-property-and-continue-editing'});
    }
    const revealCallback = this.navigateToSource.bind(this) as () => void;
    contextMenu.defaultSection().appendItem(i18nString(UIStrings.openInSourcesPanel), revealCallback,
                                            {jslogContext: 'reveal-in-sources-panel'});
    void contextMenu.show();
  }

  private handleCopyContextMenuEvent(event: Event): void {
    const target = (event.target as Element | null);

    if (!target) {
      return;
    }

    const contextMenu = this.createCopyContextMenu(event);
    void contextMenu.show();
  }

  createCopyContextMenu(event: Event): UI.ContextMenu.ContextMenu {
    const contextMenu = new UI.ContextMenu.ContextMenu(event);
    contextMenu.headerSection().appendItem(i18nString(UIStrings.copyDeclaration), () => {
      const propertyText = `${this.property.name}: ${this.property.value};`;
      Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(propertyText);
    }, {jslogContext: 'copy-declaration'});

    contextMenu.headerSection().appendItem(i18nString(UIStrings.copyProperty), () => {
      Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(this.property.name);
    }, {jslogContext: 'copy-property'});

    contextMenu.headerSection().appendItem(i18nString(UIStrings.copyValue), () => {
      Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(this.property.value);
    }, {jslogContext: 'copy-value'});

    contextMenu.headerSection().appendItem(i18nString(UIStrings.copyRule), () => {
      const ruleText = this.#parentSection.formatLeadingProperties().ruleText;
      Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(ruleText);
    }, {jslogContext: 'copy-rule'});

    contextMenu.headerSection().appendItem(i18nString(UIStrings.copyCssDeclarationAsJs),
                                           this.copyCssDeclarationAsJs.bind(this),
                                           {jslogContext: 'copy-css-declaration-as-js'});

    contextMenu.clipboardSection().appendItem(i18nString(UIStrings.copyAllDeclarations), () => {
      const allDeclarationText = this.#parentSection.formatLeadingProperties().allDeclarationText;
      Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(allDeclarationText);
    }, {jslogContext: 'copy-all-declarations'});

    contextMenu.clipboardSection().appendItem(i18nString(UIStrings.copyAllCssDeclarationsAsJs),
                                              this.copyAllCssDeclarationAsJs.bind(this),
                                              {jslogContext: 'copy-all-css-declarations-as-js'});

    contextMenu.footerSection().appendItem(i18nString(UIStrings.viewComputedValue), () => {
      void this.viewComputedValue();
    }, {jslogContext: 'view-computed-value'});

    return contextMenu;
  }

  private async viewComputedValue(): Promise<void> {
    const computedStyleWidget = ElementsPanel.instance().getComputedStyleWidget();

    if (computedStyleWidget.isHidden()) {
      await UI.ViewManager.ViewManager.instance().showView('computed');
    }

    let propertyNamePattern = '';
    if (this.isShorthand) {
      propertyNamePattern = '^' + this.property.name + '-';
    } else {
      propertyNamePattern = '^' + this.property.name + '$';
    }
    const regex = new RegExp(propertyNamePattern, 'i');
    await computedStyleWidget.filterComputedStyles(regex, this.property.name);
  }

  private copyCssDeclarationAsJs(): void {
    const cssDeclarationValue = getCssDeclarationAsJavascriptProperty(this.property);
    Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(cssDeclarationValue);
  }

  private copyAllCssDeclarationAsJs(): void {
    const leadingProperties = this.#parentSection.style().leadingProperties();
    const cssDeclarationsAsJsProperties =
        leadingProperties.filter(property => !property.disabled).map(getCssDeclarationAsJavascriptProperty);
    Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(cssDeclarationsAsJsProperties.join(',\n'));
  }

  private navigateToSource(element: Element, omitFocus?: boolean): void {
    if (!this.#parentSection.navigable) {
      return;
    }
    const propertyNameClicked = element === this.nameElement;
    const uiLocation = Bindings.CSSWorkspaceBinding.CSSWorkspaceBinding.instance().propertyUILocation(
        this.property, propertyNameClicked);
    if (uiLocation) {
      void Common.Revealer.reveal(uiLocation, omitFocus);
    }
  }

  startEditingValue(): void {
    const context: Context = {
      expanded: this.expanded,
      hasChildren: this.isExpandable(),
      isEditingName: false,
      originalProperty: this.property,
      previousContent: this.value,
    };

    // Grid definitions are often multiline. Instead of showing the authored text reformat it a little bit nicer.
    if (SDK.CSSMetadata.cssMetadata().isGridAreaDefiningProperty(this.name)) {
      const splitResult =
          TextUtils.TextUtils.Utils.splitStringByRegexes(this.value, [SDK.CSSMetadata.GridAreaRowRegex]);
      context.previousContent = splitResult.map(result => result.value.trim()).join('\n');
    }

    this.#startEditing(context);
  }

  startEditingName(): void {
    const context: Context = {
      expanded: this.expanded,
      hasChildren: this.isExpandable(),
      isEditingName: true,
      originalProperty: this.property,
      previousContent: this.name.split('\n').map(l => l.trim()).join('\n'),
    };

    this.#startEditing(context);
  }

  #startEditing(context: Context): void {
    this.contextForTest = context;

    // FIXME: we don't allow editing of longhand properties under a shorthand right now.
    if (this.parent instanceof StylePropertyTreeElement && this.parent.isShorthand) {
      return;
    }

    if (this.#lazyRender) {
      this.#stylesContainer.untrackForLazyRendering(this.listItemElement);
      this.#lazyRender = false;
      this.updateTitle();
    }

    const selectedElement = context.isEditingName ? this.nameElement : this.valueElement;
    if (!selectedElement) {
      return;
    }

    if (UI.UIUtils.isBeingEdited(selectedElement)) {
      return;
    }

    // Lie about our children to prevent expanding on double click and to collapse shorthands.
    this.setExpandable(false);

    selectedElement.parentElement?.classList.add('child-editing');
    selectedElement.textContent = context.previousContent;  // remove color swatch and the like

    function pasteHandler(this: StylePropertyTreeElement, context: Context, event: Event): void {
      const clipboardEvent = (event as ClipboardEvent);
      const clipboardData = clipboardEvent.clipboardData;
      if (!clipboardData) {
        return;
      }

      const data = clipboardData.getData('Text');
      if (!data) {
        return;
      }
      const colonIdx = data.indexOf(':');
      if (colonIdx < 0) {
        return;
      }
      const name = data.substring(0, colonIdx).trim();
      const value = data.substring(colonIdx + 1).trim();

      event.preventDefault();

      if (typeof context.originalName === 'undefined') {
        if (this.nameElement) {
          context.originalName = this.nameElement.textContent || '';
        }

        if (this.valueElement) {
          context.originalValue = this.valueElement.textContent || '';
        }
      }
      this.property.name = name;
      this.property.value = value;
      if (this.nameElement) {
        this.nameElement.textContent = name;
        this.nameElement.normalize();
      }

      if (this.valueElement) {
        this.valueElement.textContent = value;
        this.valueElement.normalize();
      }

      const target = (event.target as HTMLElement);
      void this.editingCommitted(target.textContent || '', context, 'forward');
    }

    function blurListener(this: StylePropertyTreeElement, context: Context, event: Event): void {
      const target = (event.target as HTMLElement);
      let text: (string|null) = target.textContent;
      if (!context.isEditingName) {
        text = this.value || text;
      }
      void this.editingCommitted(text || '', context, '');
    }

    this.originalPropertyText = this.property.propertyText || '';

    this.#stylesContainer.setEditingStyle(true);
    selectedElement.parentElement?.scrollIntoViewIfNeeded(false);

    this.prompt = new CSSPropertyPrompt(this, context.isEditingName, Array.from(this.#gridNames ?? []));
    this.prompt.setAutocompletionTimeout(0);

    this.prompt.addEventListener(UI.TextPrompt.Events.TEXT_CHANGED, () => {
      void this.applyFreeFlowStyleTextEdit(context);
    });

    const invalidString = this.property.getInvalidStringForInvalidProperty();
    if (invalidString) {
      UI.ARIAUtils.LiveAnnouncer.alert(invalidString);
    }

    const proxyElement = this.prompt.attachAndStartEditing(selectedElement, blurListener.bind(this, context));
    this.navigateToSource(selectedElement, true);

    proxyElement.addEventListener('keydown', this.editingNameValueKeyDown.bind(this, context), false);
    proxyElement.addEventListener('keypress', this.editingNameValueKeyPress.bind(this, context), false);
    if (context.isEditingName) {
      proxyElement.addEventListener('paste', pasteHandler.bind(this, context), false);
      proxyElement.addEventListener('contextmenu', this.handleContextMenuEvent.bind(this, context), false);
    }

    this.prompt.selectAll();
  }

  private editingNameValueKeyDown(context: Context, event: Event): void {
    if (event.handled) {
      return;
    }

    const keyboardEvent = (event as KeyboardEvent);
    const target = (keyboardEvent.target as HTMLElement);
    let result;
    if ((keyboardEvent.key === 'Enter' && !keyboardEvent.shiftKey) ||
        (context.isEditingName && keyboardEvent.key === ' ')) {
      result = 'forward';
    } else if (keyboardEvent.keyCode === UI.KeyboardShortcut.Keys.Esc.code ||
               keyboardEvent.key === Platform.KeyboardUtilities.ESCAPE_KEY) {
      result = 'cancel';
    } else if (!context.isEditingName && this.newProperty &&
               keyboardEvent.keyCode === UI.KeyboardShortcut.Keys.Backspace.code) {
      // For a new property, when Backspace is pressed at the beginning of new property value, move back to the property name.
      const selection = target.getComponentSelection();
      if (selection && selection.isCollapsed && !selection.focusOffset) {
        event.preventDefault();
        result = 'backward';
      }
    } else if (keyboardEvent.key === 'Tab') {
      result = keyboardEvent.shiftKey ? 'backward' : 'forward';
      event.preventDefault();
    }

    if (result) {
      switch (result) {
        case 'cancel':
          this.editingCancelled(context);
          if (context.isEditingName) {
            this.nameElement?.focus();
          } else {
            this.valueElement?.focus();
          }
          break;
        case 'forward':
        case 'backward':
          void this.editingCommitted(target.textContent || '', context, result);
          break;
      }

      event.consume();
      return;
    }
  }

  static shouldCommitValueSemicolon(text: string, cursorPosition: number): boolean {
    // FIXME: should this account for semicolons inside comments?
    let openQuote = '';
    const openParens: string[] = [];
    for (let i = 0; i < cursorPosition; ++i) {
      const ch = text[i];
      if (ch === '\\' && openQuote !== '') {
        ++i;
      }  // skip next character inside string
      else if (!openQuote && (ch === '"' || ch === '\'')) {
        openQuote = ch;
      } else if (ch === '[') {
        openParens.push(']');
      } else if (ch === '{') {
        openParens.push('}');
      } else if (ch === '(') {
        openParens.push(')');
      } else if (openQuote === ch) {
        openQuote = '';
      } else if (openParens.at(-1) === ch && !openQuote) {
        openParens.pop();
      }
    }
    return !openQuote && openParens.length === 0;
  }

  private editingNameValueKeyPress(context: Context, event: Event): void {
    const keyboardEvent = (event as KeyboardEvent);
    const target = (keyboardEvent.target as HTMLElement);
    const keyChar = String.fromCharCode(keyboardEvent.charCode);
    const selectionLeftOffset = this.#selectionLeftOffset(target);
    const isFieldInputTerminated =
        (context.isEditingName ? keyChar === ':' :
                                 keyChar === ';' && selectionLeftOffset !== null &&
                 StylePropertyTreeElement.shouldCommitValueSemicolon(target.textContent || '', selectionLeftOffset));
    if (isFieldInputTerminated) {
      // Enter or colon (for name)/semicolon outside of string (for value).
      event.consume(true);
      void this.editingCommitted(target.textContent || '', context, 'forward');
      return;
    }
  }

  /** @returns Selection offset relative to `element` */
  #selectionLeftOffset(element: HTMLElement): number|null {
    const selection = element.getComponentSelection();
    if (!selection?.containsNode(element, true)) {
      return null;
    }

    let leftOffset = selection.anchorOffset;
    let node: ChildNode|(Node | null) = selection.anchorNode;

    while (node !== element) {
      while (node?.previousSibling) {
        node = node.previousSibling;
        leftOffset += node.textContent?.length ?? 0;
      }
      node = node?.parentNodeOrShadowHost() ?? null;
    }

    return leftOffset;
  }

  private async applyFreeFlowStyleTextEdit(context: Context): Promise<void> {
    if (!this.prompt || !this.#stylesContainer.node()) {
      return;
    }

    const enteredText = this.prompt.text();
    if (context.isEditingName && enteredText.includes(':')) {
      void this.editingCommitted(enteredText, context, 'forward');
      return;
    }

    const valueText = this.prompt.textWithCurrentSuggestion();
    if (valueText.includes(';')) {
      return;
    }
    // Prevent destructive side-effects during live-edit. crbug.com/433889
    const parentNode = this.#stylesContainer.node();
    if (parentNode) {
      const isPseudo = Boolean(parentNode.pseudoType());
      if (isPseudo) {
        if (this.name.toLowerCase() === 'content') {
          return;
        }
        const lowerValueText = valueText.trim().toLowerCase();
        if (lowerValueText.startsWith('content:') || lowerValueText === 'display: none') {
          return;
        }
      }
    }

    if (context.isEditingName) {
      if (valueText.includes(':')) {
        await this.applyStyleText(valueText, false);
      } else if (this.hasBeenEditedIncrementally) {
        await this.applyOriginalStyle(context);
      }
    } else if (this.nameElement) {
      await this.applyStyleText(`${this.nameElement.textContent}: ${valueText}`, false);
    }
  }

  kickFreeFlowStyleEditForTest(): Promise<void> {
    const context = this.contextForTest;
    return this.applyFreeFlowStyleTextEdit((context as Context));
  }

  editingEnded(context: Context): void {
    this.setExpandable(context.hasChildren);
    if (context.expanded) {
      this.expand();
    }
    const editedElement = context.isEditingName ? this.nameElement : this.valueElement;
    // The proxyElement has been deleted, no need to remove listener.
    if (editedElement?.parentElement) {
      editedElement.parentElement.classList.remove('child-editing');
    }

    this.#stylesContainer.setEditingStyle(false);
  }

  editingCancelled(context: Context): void {
    this.removePrompt();

    if (this.hasBeenEditedIncrementally) {
      void this.applyOriginalStyle(context);
    } else if (this.newProperty && this.treeOutline) {
      this.treeOutline.removeChild(this);
    }
    this.updateTitle();

    // This should happen last, as it clears the info necessary to restore the property value after [Page]Up/Down changes.
    this.editingEnded(context);
  }

  async commitAiSuggestion(fullText: string): Promise<void> {
    const isEditingName = UI.UIUtils.isBeingEdited(this.nameElement);
    const context = {
      expanded: this.expanded,
      hasChildren: this.isExpandable(),
      isEditingName,
      originalProperty: this.property,
      previousContent: isEditingName ? this.name : this.value,
    };

    this.removePrompt();
    this.editingEnded(context);
    await this.applyStyleText(fullText, true);
  }

  private async applyOriginalStyle(context: Context): Promise<void> {
    await this.applyStyleText(this.originalPropertyText, false, context.originalProperty);
  }

  private findSibling(moveDirection: string): StylePropertyTreeElement|null {
    let target: (StylePropertyTreeElement|null)|this = this;
    do {
      const sibling: UI.TreeOutline.TreeElement|null =
          moveDirection === 'forward' ? target.nextSibling : target.previousSibling;
      target = sibling instanceof StylePropertyTreeElement ? sibling : null;
    } while (target?.inherited());

    return target;
  }

  private async editingCommitted(userInput: string, context: Context, moveDirection: string): Promise<void> {
    this.removePrompt();
    this.editingEnded(context);
    const isEditingName = context.isEditingName;
    // If the underlying property has been ripped out, always assume that the value having been entered was
    // a name-value pair and attempt to process it via the SDK.
    if (!this.nameElement || !this.valueElement) {
      return;
    }

    const nameElementValue = this.nameElement.textContent || '';
    const nameValueEntered = (isEditingName && nameElementValue.includes(':')) || !this.property;

    // Determine where to move to before making changes
    let createNewProperty = false;
    let moveToSelector = false;
    const isDataPasted = typeof context.originalName !== 'undefined';
    const isDirtyViaPaste = isDataPasted &&
        (this.nameElement.textContent !== context.originalName ||
         this.valueElement.textContent !== context.originalValue);
    const isPropertySplitPaste =
        isDataPasted && isEditingName && this.valueElement.textContent !== context.originalValue;
    let moveTo: (StylePropertyTreeElement|null)|this = this;
    const moveToOther = (isEditingName !== (moveDirection === 'forward'));
    const abandonNewProperty = this.newProperty && !userInput && (moveToOther || isEditingName);
    if (moveDirection === 'forward' && (!isEditingName || isPropertySplitPaste) ||
        moveDirection === 'backward' && isEditingName) {
      moveTo = moveTo.findSibling(moveDirection);
      if (!moveTo) {
        if (moveDirection === 'forward' && (!this.newProperty || userInput)) {
          createNewProperty = true;
        } else if (moveDirection === 'backward') {
          moveToSelector = true;
        }
      }
    }

    // Make the Changes and trigger the moveToNextCallback after updating.
    let moveToIndex = -1;
    if (moveTo !== null && this.treeOutline) {
      moveToIndex = this.treeOutline.rootElement().indexOfChild((moveTo as UI.TreeOutline.TreeElement));
    }
    const blankInput = Platform.StringUtilities.isWhitespace(userInput);
    const shouldCommitNewProperty = this.newProperty &&
        (isPropertySplitPaste || moveToOther || (!moveDirection && !isEditingName) || (isEditingName && blankInput) ||
         nameValueEntered);
    if (((userInput !== context.previousContent || isDirtyViaPaste) && !this.newProperty) || shouldCommitNewProperty) {
      let propertyText;
      if (nameValueEntered) {
        propertyText = this.nameElement.textContent;
      } else if (blankInput ||
                 (this.newProperty && Platform.StringUtilities.isWhitespace(this.valueElement.textContent || ''))) {
        propertyText = '';
      } else if (isEditingName) {
        propertyText = userInput + ': ' + this.property.value;
      } else {
        propertyText = this.property.name + ': ' + userInput;
      }
      await this.applyStyleText(propertyText || '', true);
      moveToNextCallback.call(this, this.newProperty, !blankInput, this.#parentSection);
    } else {
      if (isEditingName) {
        this.property.name = userInput;
      } else {
        this.property.value = userInput;
      }
      if (!isDataPasted && !this.newProperty) {
        this.updateTitle();
      }
      moveToNextCallback.call(this, this.newProperty, false, this.#parentSection);
    }

    /**
     * The Callback to start editing the next/previous property/selector.
     */
    function moveToNextCallback(this: StylePropertyTreeElement, alreadyNew: boolean, valueChanged: boolean,
                                section: StylePropertiesSection): void {
      if (!moveDirection) {
        this.#stylesContainer.resetFocus();
        return;
      }

      // User just tabbed through without changes.
      if (moveTo && moveTo.parent) {
        if (isEditingName) {
          moveTo.startEditingValue();
        } else {
          moveTo.startEditingName();
        }
        return;
      }

      // User has made a change then tabbed, wiping all the original treeElements.
      // Recalculate the new treeElement for the same property we were going to edit next.
      if (moveTo && !moveTo.parent) {
        const rootElement = section.propertiesTreeOutline.rootElement();
        if (moveDirection === 'forward' && blankInput && !isEditingName) {
          --moveToIndex;
        }
        if (moveToIndex >= rootElement.childCount() && !this.newProperty) {
          createNewProperty = true;
        } else {
          const treeElement =
              (moveToIndex >= 0 ? rootElement.childAt(moveToIndex) : null) as StylePropertyTreeElement | null;
          if (treeElement) {
            if (alreadyNew && blankInput) {
              if (moveDirection === 'forward') {
                treeElement.startEditingName();
              } else {
                treeElement.startEditingValue();
              }
            } else if (!isEditingName || isPropertySplitPaste) {
              treeElement.startEditingName();
            } else {
              treeElement.startEditingValue();
            }
            return;
          }
          if (!alreadyNew) {
            moveToSelector = true;
          }
        }
      }

      // Create a new attribute in this section (or move to next editable selector if possible).
      if (createNewProperty) {
        if (alreadyNew && !valueChanged && (isEditingName !== (moveDirection === 'backward'))) {
          return;
        }

        section.addNewBlankProperty().startEditingName();
        return;
      }

      if (abandonNewProperty) {
        moveTo = this.findSibling(moveDirection);
        const sectionToEdit = (moveTo || moveDirection === 'backward') ? section : section.nextEditableSibling();
        if (sectionToEdit) {
          if (sectionToEdit.isHeaderEditable()) {
            sectionToEdit.startEditingSelector();
          } else {
            sectionToEdit.moveEditorFromSelector(moveDirection);
          }
        }
        return;
      }

      if (moveToSelector) {
        if (section.isHeaderEditable()) {
          section.startEditingSelector();
        } else {
          section.moveEditorFromSelector(moveDirection);
        }
      }
    }
  }

  private removePrompt(): void {
    // BUG 53242. This cannot go into editingEnded(), as it should always happen first for any editing outcome.
    if (this.prompt) {
      this.prompt.detach();
      this.prompt = null;
      this.section().activeAiSuggestion = undefined;
    }
  }

  styleTextAppliedForTest(): void {
  }

  // Changes to an item that isn't connected to the DOM are not applied to the style.
  #isConnected(): boolean {
    return this.listItemElement.isConnected;
  }

  applyStyleText(styleText: string, majorChange: boolean, property?: SDK.CSSProperty.CSSProperty|null): Promise<void> {
    if (!this.#isConnected()) {
      return Promise.resolve();
    }
    return this.applyStyleThrottler.schedule(this.innerApplyStyleText.bind(this, styleText, majorChange, property));
  }

  private async innerApplyStyleText(styleText: string, majorChange: boolean,
                                    property?: SDK.CSSProperty.CSSProperty|null): Promise<void> {
    // this.property might have been nulled at the end of the last innerApplyStyleText.
    if (!this.treeOutline || !this.property) {
      return;
    }

    if (!this.#isConnected()) {
      return;
    }

    const oldStyleRange = this.style.range;
    if (!oldStyleRange) {
      return;
    }

    const hasBeenEditedIncrementally = this.hasBeenEditedIncrementally;
    styleText = styleText.replace(/[\xA0\t]/g, ' ').trim();  // Replace &nbsp; with whitespace.
    if (!styleText.length && majorChange && this.newProperty && !hasBeenEditedIncrementally) {
      // The user deleted everything and never applied a new property value via Up/Down scrolling/live editing, so remove the tree element and update.
      this.parent?.removeChild(this);
      return;
    }

    const currentNode = this.#stylesContainer.node();
    this.#stylesContainer.setUserOperation(true);
    this.#stylesContainer.suppressResets();

    styleText += Platform.StringUtilities.findUnclosedCssQuote(styleText);
    styleText += ')'.repeat(Platform.StringUtilities.countUnmatchedLeftParentheses(styleText));

    // Append a ";" if the new text does not end in ";".
    // FIXME: this does not handle trailing comments.
    if (styleText.length && !/;\s*$/.test(styleText)) {
      styleText += ';';
    }

    const overwriteProperty = !this.newProperty || hasBeenEditedIncrementally;
    let success: boolean = await this.property.setText(styleText, majorChange, overwriteProperty);
    if (success && majorChange) {
      Badges.UserBadges.instance().recordAction(Badges.BadgeAction.CSS_RULE_MODIFIED);
    }

    // Revert to the original text if applying the new text failed
    if (hasBeenEditedIncrementally && majorChange && !success) {
      majorChange = false;
      success = await this.property.setText(this.originalPropertyText, majorChange, overwriteProperty);
    }
    this.#stylesContainer.setUserOperation(false);

    // TODO: using this.property.index to access its containing StyleDeclaration's property will result in
    // off-by-1 errors when the containing StyleDeclaration's respective property has already been deleted.
    // These referencing logic needs to be updated to be more robust.
    const updatedProperty = property || this.style.propertyAt(this.property.index);
    const isPropertyWithinBounds = this.property.index < this.style.allProperties().length;
    if (!success || (!updatedProperty && isPropertyWithinBounds)) {
      if (majorChange) {
        // It did not apply, cancel editing.
        if (this.newProperty) {
          this.treeOutline.removeChild(this);
        } else {
          this.updateTitle();
        }
      }
      this.styleTextAppliedForTest();
      return;
    }

    this.#matchedStyles.resetActiveProperties();
    this.hasBeenEditedIncrementally = true;

    // null check for updatedProperty before setting this.property as the code never expects this.property to be undefined or null.
    // This occurs when deleting the last index of a StylePropertiesSection as this.style._allProperties array gets updated
    // before we index it when setting the value for updatedProperty
    const deleteProperty = majorChange && !styleText.length;
    if (!deleteProperty && updatedProperty) {
      this.property = updatedProperty;
    }

    // Only track committed edits (`majorChange` is true), skipping intermediate live previews and reverts.
    if (majorChange) {
      const newName = deleteProperty ? '' : this.property.name;
      const newValue = deleteProperty ? '' : this.property.value;
      Elements.StyleChanges.trackStylePropertyEdit(
          this.#stylesContainer.changeTracker,
          currentNode ?? this.#matchedStyles.node(),
          {
            ruleHeader: this.#parentSection.headerText(),
            oldName: this.#lastCommittedProperty.name,
            oldValue: this.#lastCommittedProperty.value,
            newName,
            newValue,
          },
      );
      this.#lastCommittedProperty = {name: newName, value: newValue};
    }

    if (currentNode === this.node()) {
      this.updatePane();
    }

    this.styleTextAppliedForTest();
  }

  override ondblclick(): boolean {
    return true;  // handled
  }

  override isEventWithinDisclosureTriangle(event: Event): boolean {
    return event.target === this.expandElement;
  }

  renderActiveAiSuggestion(activeAiSuggestion: ActiveAiSuggestionProperty): void {
    if (!this.prompt) {
      return;
    }
    const isEditingName = UI.UIUtils.isBeingEdited(this.nameElement);
    if (isEditingName) {
      this.prompt.applySuggestion({text: activeAiSuggestion.name, disableAcceptSuggestionOnStopCharacters: true}, true);
      this.#showGhostTextInValue(activeAiSuggestion.value);
    } else {
      // Only has ghost text for one field - name part or value part
      const currentSuggestedText = isEditingName ? activeAiSuggestion.name : activeAiSuggestion.value;
      this.prompt.applySuggestion({text: currentSuggestedText, disableAcceptSuggestionOnStopCharacters: true}, true);
    }
  }

  clearActiveAiSuggestion(): void {
    this.#clearGhostTextInValue();
  }

  #showGhostTextInValue(text: string): void {
    if (!this.valueElement) {
      return;
    }
    this.#clearGhostTextInValue();
    if (this.value === text) {
      return;
    }
    if (this.value) {
      // If there is an existing value, and user is editing the name field
      // which leads to a new value suggestion, then the previous value should no
      // longer be valid.
      this.listItemElement.classList.add('not-parsed-ok', 'invalid-property-value');
    }
    const ghostTextElement = document.createElement('span');
    ghostTextElement.classList.add('ghost-value-prediction');
    ghostTextElement.textContent = text;
    this.valueElement.insertAdjacentElement('afterend', ghostTextElement);
  }

  #clearGhostTextInValue(): void {
    const ghostTextElement = this.listItemElement.querySelector('.ghost-value-prediction');
    if (!ghostTextElement) {
      return;
    }
    ghostTextElement.remove();
    // If there's no value, there's nothing to restore
    if (!this.value) {
      return;
    }
    // Restore original classes
    if (this.property.parsedOk) {
      this.listItemElement.classList.remove('not-parsed-ok', 'invalid-property-value');
    } else {
      const invalidPropertyValue = SDK.CSSMetadata.cssMetadata().isCSSPropertyName(this.property.name);
      if (!invalidPropertyValue) {
        this.listItemElement.classList.remove('invalid-property-value');
      }
    }
  }
}

export class GhostStylePropertyTreeElement extends StylePropertyTreeElement {
  constructor(stylesContainer: StylesContainer, section: StylePropertiesSection,
              matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles, property: SDK.CSSProperty.CSSProperty) {
    super({
      stylesContainer,
      section,
      matchedStyles,
      property,
      isShorthand: false,
      inherited: false,
      overloaded: false,
      newProperty: false,
    });
  }

  override onattach(): void {
    this.listItemElement.classList.add('ghost-row');
    this.updateTitle();
  }

  override updateTitle(): void {
    this.listItemElement.removeChildren();
    this.nameElement = Renderer.renderNameElement(this.name);
    this.listItemElement.appendChild(this.nameElement);
    this.listItemElement.createChild('span', 'styles-name-value-separator').textContent = ': ';
    this.valueElement = this.listItemElement.createChild('span');
    this.valueElement.textContent = this.value;
    this.listItemElement.createChild('span', 'styles-semicolon').textContent = ';';
  }
}

export interface Context {
  expanded: boolean;
  hasChildren: boolean;
  isEditingName: boolean;
  originalProperty?: SDK.CSSProperty.CSSProperty;
  originalName?: string;
  originalValue?: string;
  previousContent: string;
}

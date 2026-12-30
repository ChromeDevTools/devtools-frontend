// Copyright 2016 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import type * as Protocol from '../../generated/protocol.js';
import * as CodeMirror from '../../third_party/codemirror.next/codemirror.next.js';
import * as Common from '../common/common.js';
import * as HostModule from '../host/host.js';
import * as Platform from '../platform/platform.js';
import * as TextUtils from '../text_utils/text_utils.js';

import type {CSSMatchedStyles} from './CSSMatchedStyles.js';
import {cssMetadata, GridAreaRowRegex} from './CSSMetadata.js';
import type {Edit} from './CSSModel.js';
import {
  type BottomUpTreeMatching,
  type Match,
  matchDeclaration,
  type Matcher,
  stripComments,
} from './CSSPropertyParser.js';
import {CSSWideKeywordMatcher, ImportantMatcher} from './CSSPropertyParserMatchers.js';
import type {CSSStyleDeclaration} from './CSSStyleDeclaration.js';
import {textEditorIndentSettingDescriptor} from './SDKSettings.js';

export const enum Events {
  LOCAL_VALUE_UPDATED = 'localValueUpdated',
}

export interface EventTypes {
  [Events.LOCAL_VALUE_UPDATED]: void;
}

export class CSSProperty extends Common.ObjectWrapper.ObjectWrapper<EventTypes> {
  ownerStyle: CSSStyleDeclaration;
  index: number;
  name: string;
  value: string;
  important: boolean;
  disabled: boolean;
  parsedOk: boolean;
  implicit: boolean;
  text: string|null|undefined;
  range: TextUtils.TextRange.TextRange|null;
  #active = true;
  #nameRange: TextUtils.TextRange.TextRange|null = null;
  #valueRange: TextUtils.TextRange.TextRange|null = null;
  #invalidString?: Common.UIString.LocalizedString;
  #longhandProperties: CSSProperty[] = [];

  constructor(
      ownerStyle: CSSStyleDeclaration, index: number, name: string, value: string, important: boolean,
      disabled: boolean, parsedOk: boolean, implicit: boolean, text?: string|null, range?: Protocol.CSS.SourceRange,
      longhandProperties?: Protocol.CSS.CSSProperty[]) {
    super();
    this.ownerStyle = ownerStyle;
    this.index = index;
    this.name = name;
    this.value = value;
    this.important = important;
    this.disabled = disabled;
    this.parsedOk = parsedOk;
    this.implicit = implicit;  // A longhand, implicitly set by missing values of shorthand.
    this.text = text;
    this.range = range ? TextUtils.TextRange.TextRange.fromObject(range) : null;

    if (longhandProperties && longhandProperties.length > 0) {
      for (const property of longhandProperties) {
        this.#longhandProperties.push(
            new CSSProperty(ownerStyle, ++index, property.name, property.value, important, disabled, parsedOk, true));
      }
    } else {
      // Blink would not parse shorthands containing 'var()' functions:
      // https://drafts.csswg.org/css-variables/#variables-in-shorthands).
      // Therefore we manually check if the current property is a shorthand,
      // and fills its longhand components with empty values.
      const longhandNames = cssMetadata().getLonghands(name);
      for (const longhandName of longhandNames || []) {
        this.#longhandProperties.push(
            new CSSProperty(ownerStyle, ++index, longhandName, '', important, disabled, parsedOk, true));
      }
    }
  }

  static parsePayload(ownerStyle: CSSStyleDeclaration, index: number, payload: Protocol.CSS.CSSProperty): CSSProperty {
    // The following default field values are used in the payload:
    // important: false
    // parsedOk: true
    // implicit: false
    // disabled: false
    const result = new CSSProperty(
        ownerStyle, index, payload.name, payload.value, payload.important || false, payload.disabled || false,
        ('parsedOk' in payload) ? Boolean(payload.parsedOk) : true, Boolean(payload.implicit), payload.text,
        payload.range, payload.longhandProperties);
    return result;
  }

  parseExpression(expression: string, matchedStyles: CSSMatchedStyles, computedStyles: Map<string, string>|null):
      BottomUpTreeMatching|null {
    if (!this.parsedOk) {
      return null;
    }

    return matchDeclaration(this.name, expression, this.#matchers(matchedStyles, computedStyles));
  }

  parseValue(matchedStyles: CSSMatchedStyles, computedStyles: Map<string, string>|null): BottomUpTreeMatching|null {
    if (!this.parsedOk) {
      return null;
    }

    return matchDeclaration(this.name, this.value, this.#matchers(matchedStyles, computedStyles));
  }

  #matchers(matchedStyles: CSSMatchedStyles, computedStyles: Map<string, string>|null): Array<Matcher<Match>> {
    const matchers = matchedStyles.propertyMatchers(this.ownerStyle, computedStyles);

    matchers.push(new CSSWideKeywordMatcher(this, matchedStyles), new ImportantMatcher());
    return matchers;
  }

  #ensureRanges(): void {
    if (this.#nameRange && this.#valueRange) {
      return;
    }
    const range = this.range;
    const text = this.text ? new TextUtils.Text.Text(this.text) : null;
    if (!range || !text) {
      return;
    }

    const nameIndex = text.value().indexOf(this.name);
    const valueIndex = text.value().lastIndexOf(this.value);
    if (nameIndex === -1 || valueIndex === -1 || nameIndex > valueIndex) {
      return;
    }

    const nameSourceRange = new TextUtils.TextRange.SourceRange(nameIndex, this.name.length);
    const valueSourceRange = new TextUtils.TextRange.SourceRange(valueIndex, this.value.length);

    this.#nameRange = rebase(text.toTextRange(nameSourceRange), range.startLine, range.startColumn);
    this.#valueRange = rebase(text.toTextRange(valueSourceRange), range.startLine, range.startColumn);

    function rebase(oneLineRange: TextUtils.TextRange.TextRange, lineOffset: number, columnOffset: number):
        TextUtils.TextRange.TextRange {
      if (oneLineRange.startLine === 0) {
        oneLineRange.startColumn += columnOffset;
        oneLineRange.endColumn += columnOffset;
      }
      oneLineRange.startLine += lineOffset;
      oneLineRange.endLine += lineOffset;
      return oneLineRange;
    }
  }

  nameRange(): TextUtils.TextRange.TextRange|null {
    this.#ensureRanges();
    return this.#nameRange;
  }

  valueRange(): TextUtils.TextRange.TextRange|null {
    this.#ensureRanges();
    return this.#valueRange;
  }

  rebase(edit: Edit): void {
    if (this.ownerStyle.styleSheetId !== edit.styleSheetId) {
      return;
    }
    if (this.range) {
      this.range = this.range.rebaseAfterTextEdit(edit.oldRange, edit.newRange);
    }
  }

  setActive(active: boolean): void {
    this.#active = active;
  }

  get propertyText(): string|null {
    if (this.text !== undefined) {
      return this.text;
    }

    if (this.name === '') {
      return '';
    }
    return this.name + ': ' + this.value + (this.important ? ' !important' : '') + ';';
  }

  activeInStyle(): boolean {
    return this.#active;
  }

  async setText(propertyText: string, majorChange: boolean, overwrite?: boolean): Promise<boolean> {
    if (!this.ownerStyle) {
      throw new Error('No ownerStyle for property');
    }

    if (!this.ownerStyle.styleSheetId) {
      throw new Error('No owner style id');
    }

    if (!this.range || !this.ownerStyle.range) {
      throw new Error('Style not editable');
    }

    if (majorChange) {
      HostModule.userMetrics.actionTaken(HostModule.UserMetrics.Action.StyleRuleEdited);
      if (this.ownerStyle.parentRule?.isKeyframeRule()) {
        HostModule.userMetrics.actionTaken(HostModule.UserMetrics.Action.StylePropertyInsideKeyframeEdited);
      }

      if (this.name.startsWith('--')) {
        HostModule.userMetrics.actionTaken(HostModule.UserMetrics.Action.CustomPropertyEdited);
      }
    }

    if (overwrite && propertyText === this.propertyText) {
      this.ownerStyle.cssModel().domModel().markUndoableState(!majorChange);
      return true;
    }

    const range = this.range.relativeTo(this.ownerStyle.range.startLine, this.ownerStyle.range.startColumn);
    const cssText = this.ownerStyle.cssText;
    const indentation = cssText ?
        this.#detectIndentation(cssText) :
        this.ownerStyle.cssModel().target().targetManager().settings.resolve(textEditorIndentSettingDescriptor).get();
    const leadingNewline = !cssText || /^[ \t]*\r?\n/.test(cssText);
    const trailingNewline = !cssText || /\r?\n[ \t]*$/.test(cssText);
    const endIndentation = cssText && trailingNewline ? indentation.substring(0, this.ownerStyle.range.endColumn) : '';
    const text = new TextUtils.Text.Text(cssText || '');
    const newStyleText = text.replaceRange(range, Platform.StringUtilities.sprintf(';%s;', propertyText));
    const styleText =
        CSSProperty.formatStyle(newStyleText, indentation, endIndentation, {leadingNewline, trailingNewline});
    return await this.ownerStyle.setText(styleText, majorChange);
  }

  static formatStyle(styleText: string, indentation: string, endIndentation: string,
                     options?: {leadingNewline?: boolean, trailingNewline?: boolean}): string {
    const leadingNewline = options?.leadingNewline ?? true;
    const trailingNewline = options?.trailingNewline ?? true;
    const doubleIndent = indentation.substring(endIndentation.length) + indentation;
    if (indentation) {
      indentation = '\n' + indentation;
    }
    let result = '';
    let propertyName = '';
    let propertyText = '';
    let insideProperty = false;
    let needsSemi = false;

    tokenizeCss(styleText, processToken);
    if (insideProperty) {
      flushProperty('');
    }
    result = result.trimEnd();
    return result + (indentation && trailingNewline ? '\n' + endIndentation : '');

    function propertyIndent(): string {
      return !leadingNewline && !result.trimEnd() ? '' : indentation;
    }

    function flushProperty(terminator: string): void {
      // While `propertyText` can generally be trimmed, doing so
      // breaks valid CSS declarations such as `--foo:  ;` which would
      // then produce invalid CSS of the form `--foo:;`. This
      // implementation takes special care to restore a single
      // whitespace token in this edge case. https://crbug.com/1071296
      const trimmedPropertyText = propertyText.trim();
      result = result.trimEnd() + propertyIndent() + trimmedPropertyText +
          (trimmedPropertyText.endsWith(':') ? ' ' : '') + terminator;
      needsSemi = false;
      insideProperty = false;
      propertyName = '';
    }

    function processToken(token: string, tokenType: CssTokenType): void {
      if (!insideProperty) {
        const disabledProperty = tokenType === 'comment' && isDisabledProperty(token);
        const isPropertyStart = tokenType === 'property';
        if (disabledProperty) {
          result = result.trimEnd() + propertyIndent() + token;
        } else if (isPropertyStart) {
          insideProperty = true;
          propertyText = token;
        } else if (token !== ';' || needsSemi) {
          result += token;
          if (token.trim() && tokenType !== 'comment') {
            needsSemi = token !== ';';
          }
        }
        if (token === '{' && !tokenType) {
          needsSemi = false;
        }
        return;
      }

      if (token === '}' || token === ';') {
        flushProperty(token);
        return;
      }
      if (cssMetadata().isGridAreaDefiningProperty(propertyName)) {
        const rowResult = GridAreaRowRegex.exec(token);
        if (rowResult?.index === 0 && !propertyText.trimEnd().endsWith(']')) {
          propertyText = propertyText.trimEnd() + '\n' + doubleIndent;
        }
      }
      if (!propertyName && token === ':') {
        propertyName = propertyText;
      }
      propertyText += token;
    }

    function isDisabledProperty(text: string): boolean {
      const colon = text.indexOf(':');
      if (colon === -1) {
        return false;
      }
      const propertyName = text.substring(2, colon).trim();
      return cssMetadata().isCSSPropertyName(propertyName);
    }
  }

  #detectIndentation(text: string): string {
    const lines = text.split('\n');
    if (lines.length < 2) {
      return '';
    }
    return TextUtils.TextUtils.Utils.lineIndent(lines[1]);
  }

  setValue(newValue: string, majorChange: boolean, overwrite: boolean, userCallback?: ((arg0: boolean) => void)): void {
    const text = this.name + ': ' + newValue + (this.important ? ' !important' : '') + ';';
    void this.setText(text, majorChange, overwrite).then(userCallback);
  }

  // Updates the value stored locally and emits an event to signal its update.
  setLocalValue(value: string): void {
    this.value = value;
    this.dispatchEventToListeners(Events.LOCAL_VALUE_UPDATED);
  }

  async setDisabled(disabled: boolean): Promise<boolean> {
    if (!this.ownerStyle) {
      return false;
    }
    if (disabled === this.disabled) {
      return true;
    }
    if (!this.text) {
      return true;
    }
    const propertyText = this.text.trim();
    // Ensure that if we try to enable/disable a property that has no semicolon (which is only legal
    // in the last position of a css rule), we add it. This ensures that if we then later try
    // to re-enable/-disable the rule, we end up with legal syntax (if the user adds more properties
    // after the disabled rule).
    const appendSemicolonIfMissing = (propertyText: string): string =>
        propertyText + (propertyText.endsWith(';') ? '' : ';');
    let text: string;
    if (disabled) {
      // We remove comments before wrapping comment tags around propertyText, because otherwise it will
      // create an unmatched trailing `*/`, making the text invalid. This will result in disabled
      // CSSProperty losing its original comments, but since escaping comments will result in the parser
      // to completely ignore and then lose this declaration, this is the best compromise so far.
      text = '/* ' + appendSemicolonIfMissing(stripComments(propertyText)) + ' */';
    } else {
      text = appendSemicolonIfMissing(this.text.substring(2, propertyText.length - 2).trim());
    }
    return await this.setText(text, true, true);
  }

  /**
   * This stores the warning string when a CSS Property is improperly parsed.
   */
  setDisplayedStringForInvalidProperty(invalidString: Common.UIString.LocalizedString): void {
    this.#invalidString = invalidString;
  }

  /**
   * Retrieve the warning string for a screen reader to announce when editing the property.
   */
  getInvalidStringForInvalidProperty(): Common.UIString.LocalizedString|undefined {
    return this.#invalidString;
  }

  getLonghandProperties(): CSSProperty[] {
    return this.#longhandProperties;
  }

  ignoreErrors(): boolean {
    function hasUnknownVendorPrefix(string: string): boolean {
      return !string.startsWith('-webkit-') && /^[-_][\w\d]+-\w/.test(string);
    }

    const name = this.name.toLowerCase();

    // IE hack.
    if (name.charAt(0) === '_') {
      return true;
    }

    // IE has a different format for this.
    if (name === 'filter') {
      return true;
    }

    // Common IE-specific property prefix.
    if (name.startsWith('scrollbar-')) {
      return true;
    }
    if (hasUnknownVendorPrefix(name)) {
      return true;
    }

    const value = this.value.toLowerCase();

    // IE hack.
    if (value.endsWith('\\9')) {
      return true;
    }
    if (hasUnknownVendorPrefix(value)) {
      return true;
    }

    return false;
  }
}

type CssTokenType = 'comment'|'property'|null;

const cssStylesParser = CodeMirror.css.cssLanguage.parser.configure({top: 'Styles'});

function tokenizeCss(line: string, callback: (value: string, style: CssTokenType) => void): void {
  const tree = cssStylesParser.parse(line);
  let pos = 0;
  tree.iterate({
    enter(node) {
      if (node.node.firstChild || node.to <= node.from) {
        return;
      }
      const from = Math.max(pos, node.from);
      if (node.to <= from) {
        return;
      }
      if (from > pos) {
        callback(line.slice(pos, from), null);
      }
      let tokenType: CssTokenType = null;
      switch (node.name) {
        case 'Comment':
          tokenType = 'comment';
          break;
        case 'PropertyName':
        case 'VariableName':
          if (node.node.parent?.name === 'Declaration' && !prevNonCommentSibling(node.node)) {
            tokenType = 'property';
          }
          break;
        case 'TagName':
          // Incomplete or malformed declarations (e.g. after ":;") can be parsed
          // as a TagName inside an error-recovered RuleSet without a Block.
          // Skip TagName when it belongs to an actual nested RuleSet with a Block
          // (e.g. "& div { color: blue; }").
          if (!isInsideRuleSetWithBlock(node.node)) {
            tokenType = 'property';
          }
          break;
        case 'PseudoClassName':
          // After malformed declarations like ":; color: red;" or ":; /* c */ color: red;",
          // Lezer's error recovery parses the following property name as a PseudoClassName
          // preceded by an error node rather than a ":" or "::" token.
          if (!isInsideRuleSetWithBlock(node.node) && prevNonCommentSibling(node.node)?.type.isError) {
            tokenType = 'property';
          }
          break;
      }
      callback(line.slice(from, node.to), tokenType);
      pos = node.to;
    },
  });
  if (pos < line.length) {
    callback(line.slice(pos), null);
  }
}

function prevNonCommentSibling(node: CodeMirror.SyntaxNode): CodeMirror.SyntaxNode|null {
  let sibling = node.prevSibling;
  while (sibling?.name === 'Comment') {
    sibling = sibling.prevSibling;
  }
  return sibling;
}

function isInsideRuleSetWithBlock(node: CodeMirror.SyntaxNode): boolean {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (parent.name === 'RuleSet') {
      return parent.getChild('Block') !== null;
    }
  }
  return false;
}

// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import * as ObjectUI from '../../ui/legacy/components/object_ui/object_ui.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';
import {html, type LitTemplate} from '../../ui/lit/lit.js';

const {widget} = UI.Widget;

const MAX_TOKENIZABLE_STRING_LENGTH = 10000;
const LONG_STRING_VISIBLE_LENGTH = 5000;

export const getMaxTokenizableStringLength = (): number => {
  return MAX_TOKENIZABLE_STRING_LENGTH;
};

export const getLongStringVisibleLength = (): number => {
  return LONG_STRING_VISIBLE_LENGTH;
};

let tokenizerRegexes: RegExp[]|null = null;
let tokenizerTypes: string[]|null = null;

function getOrCreateTokenizers(): {
  tokenizerRegexes: RegExp[],
  tokenizerTypes: string[],
} {
  if (!tokenizerRegexes || !tokenizerTypes) {
    const controlCodes = '\\u0000-\\u0020\\u007f-\\u009f';
    const linkStringRegex = new RegExp('(?:[a-zA-Z][a-zA-Z0-9+.-]{2,}:\\/\\/|data:|www\\.)[^\\s' + controlCodes +
                                           '"]{2,}[^\\s' + controlCodes + '"\')}\\],:;.!?]',
                                       'u');
    const pathLineRegex = /(?:\/[\w\.-]*)+\:[\d]+/;
    const timeRegex = /took [\d]+ms/;
    const eventRegex = /'\w+' event/;
    const milestoneRegex = /\sM[6-7]\d/;
    const autofillRegex = /\(suggested: \"[\w-]+\"\)/;
    const handlers = new Map<RegExp, string>();
    handlers.set(linkStringRegex, 'url');
    handlers.set(pathLineRegex, 'url');
    handlers.set(timeRegex, 'time');
    handlers.set(eventRegex, 'event');
    handlers.set(milestoneRegex, 'milestone');
    handlers.set(autofillRegex, 'autofill');
    tokenizerRegexes = Array.from(handlers.keys());
    tokenizerTypes = Array.from(handlers.values());
    return {tokenizerRegexes, tokenizerTypes};
  }
  return {tokenizerRegexes, tokenizerTypes};
}

export function tokenizeMessageText(string: string): Array<{
  text: string,
  type?: string,
}> {
  const {tokenizerRegexes, tokenizerTypes} = getOrCreateTokenizers();
  if (string.length > getMaxTokenizableStringLength()) {
    return [{text: string, type: undefined}];
  }
  const results = TextUtils.TextUtils.Utils.splitStringByRegexes(string, tokenizerRegexes);
  return results.map(result => ({text: result.value, type: tokenizerTypes[result.regexIndex]}));
}

export function tokenizeAndLinkify<T>(string: string,
                                      linkifier: (arg0: string, arg1: Platform.DevToolsPath.UrlString, arg2?: number,
                                                  arg3?: number) => T): Array<T|string> {
  const nodes: Array<T|string> = [];
  const tokens = tokenizeMessageText(string);
  let isBlob = false;
  for (const token of tokens) {
    if (!token.text) {
      continue;
    }
    if (isBlob) {
      token.text = `blob:${token.text}`;
      isBlob = !isBlob;
    }
    if (token.text === '\'blob:' && token === tokens[0]) {
      isBlob = true;
      token.text = '\'';
    }
    switch (token.type) {
      case 'url': {
        const realURL = (token.text.startsWith('www.') ? 'http://' + token.text : token.text);
        const splitResult = Common.ParsedURL.ParsedURL.splitLineAndColumn(realURL);
        const sourceURL = Common.ParsedURL.ParsedURL.removeWasmFunctionInfoFromURL(splitResult.url);
        if (splitResult) {
          nodes.push(linkifier(token.text, sourceURL, splitResult.lineNumber, splitResult.columnNumber));
        } else {
          nodes.push(linkifier(token.text, Platform.DevToolsPath.EmptyUrlString));
        }
        break;
      }
      default:
        nodes.push(token.text);
        break;
    }
  }
  return nodes;
}

export interface LinkifyTextOptions {
  initiatorId?: Components.Linkifier.OpenInNewTabInitiatorIdOrProvider;
  onRef?: (el: HTMLElement) => void;
}

export function linkifyText(text: string, options?: LinkifyTextOptions): LitTemplate {
  if (text.length > getMaxTokenizableStringLength()) {
    return html`${widget(ObjectUI.ObjectPropertiesSection.ExpandableTextPropertyValue, {
      text,
      maxLength: getLongStringVisibleLength(),
    })}`;
  }
  const parts = tokenizeAndLinkify(
      text, (linkText, url, lineNumber, columnNumber) => Components.Linkifier.Linkifier.renderLinkifiedUrl(url, {
        text: linkText,
        lineNumber,
        columnNumber,
        initiatorId: options?.initiatorId,
        onRef: options?.onRef,
      }));
  return html`${parts}`;
}

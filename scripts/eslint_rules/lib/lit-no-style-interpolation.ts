// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {isLitHtmlTemplateCall} from './utils/lit.ts';
import {createRule} from './utils/ruleCreator.ts';

function isAttrNameChar(ch: string): boolean {
  return /[A-Za-z0-9_.:@?-]/.test(ch);
}

export default createRule({
  name: 'lit-no-style-interpolation',
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Disallow string interpolations inside `style="..."` attributes in Lit `html` templates.',
      category: 'Best Practices',
    },
    messages: {
      styleInterpolation: 'Avoid interpolating expressions inside a quoted `style="..."` attribute in Lit templates. ' +
          'Use `style=${Directives.styleMap({...})}` instead.',
    },
    schema: [],
  },
  defaultOptions: [],
  create(context) {
    const sourceCode = context.sourceCode;
    return {
      TaggedTemplateExpression(node) {
        if (!isLitHtmlTemplateCall(node) || node.quasi.expressions.length === 0) {
          return;
        }
        const quasis = node.quasi.quasis;

        let inComment = false;
        let inTag = false;
        let quote: '"'|'\''|null = null;
        let attrName = '';
        let attrStartOffset = -1;
        let waitingForAttrValue = false;
        let inStyleAttr = false;
        let reportedCurrentStyleAttr = false;

        for (let q = 0; q < quasis.length; q++) {
          const quasi = quasis[q];
          const text = quasi.value.raw;
          // `quasi.range[0]` points to the opening `` ` `` or `}`.
          const textBaseOffset = quasi.range[0] + 1;

          let i = 0;
          while (i < text.length) {
            if (inComment) {
              if (text.startsWith('-->', i)) {
                inComment = false;
                i += 3;
              } else {
                i++;
              }
              continue;
            }

            if (quote !== null) {
              if (text[i] === quote) {
                quote = null;
                inStyleAttr = false;
                reportedCurrentStyleAttr = false;
                attrName = '';
                attrStartOffset = -1;
              }
              i++;
              continue;
            }

            if (!inTag) {
              if (text.startsWith('<!--', i)) {
                inComment = true;
                i += 4;
                continue;
              }
              if (text[i] === '<' && i + 1 < text.length && /[A-Za-z]/.test(text[i + 1])) {
                inTag = true;
                attrName = '';
                attrStartOffset = -1;
                waitingForAttrValue = false;
                // Skip tag name.
                i += 2;
                while (i < text.length && /[A-Za-z0-9_-]/.test(text[i])) {
                  i++;
                }
                continue;
              }
              i++;
              continue;
            }

            // Inside an opening tag, outside quotes.
            const ch = text[i];
            if (ch === '>') {
              inTag = false;
              attrName = '';
              attrStartOffset = -1;
              waitingForAttrValue = false;
              i++;
              continue;
            }

            if (waitingForAttrValue) {
              if (/\s/.test(ch)) {
                i++;
                continue;
              }
              if (ch === '"' || ch === '\'') {
                quote = ch;
                inStyleAttr = attrName.toLowerCase() === 'style';
                reportedCurrentStyleAttr = false;
                waitingForAttrValue = false;
                i++;
                continue;
              }
              // Unquoted static attribute value: skip until whitespace or `>`.
              waitingForAttrValue = false;
              attrName = '';
              attrStartOffset = -1;
              while (i < text.length && !/[\s>]/.test(text[i])) {
                i++;
              }
              continue;
            }

            if (ch === '=') {
              waitingForAttrValue = true;
              i++;
              continue;
            }

            if (/\s/.test(ch) || ch === '/') {
              if (attrName) {
                // Keep `attrName` across whitespace in case `=` follows (`style = "..."`).
                i++;
                while (i < text.length && /\s/.test(text[i])) {
                  i++;
                }
                if (i < text.length && text[i] !== '=') {
                  attrName = '';
                  attrStartOffset = -1;
                }
                continue;
              }
              i++;
              continue;
            }

            if (isAttrNameChar(ch)) {
              attrStartOffset = textBaseOffset + i;
              const start = i;
              while (i < text.length && isAttrNameChar(text[i])) {
                i++;
              }
              attrName = text.slice(start, i);
              continue;
            }

            i++;
          }

          // Between quasi `q` and quasi `q + 1` is `expressions[q]`.
          if (q < quasis.length - 1) {
            if (inStyleAttr && !reportedCurrentStyleAttr) {
              reportedCurrentStyleAttr = true;
              const reportStart = attrStartOffset >= 0 ? attrStartOffset : node.quasi.expressions[q].range[0];
              const reportEnd = node.quasi.expressions[q].range[1];
              context.report({
                node: node.quasi.expressions[q],
                loc: {
                  start: sourceCode.getLocFromIndex(reportStart),
                  end: sourceCode.getLocFromIndex(reportEnd),
                },
                messageId: 'styleInterpolation',
              });
            } else if (waitingForAttrValue) {
              // Unquoted binding like `style=${Directives.styleMap(...)}`.
              waitingForAttrValue = false;
              attrName = '';
              attrStartOffset = -1;
            }
          }
        }
      },
    };
  },
});

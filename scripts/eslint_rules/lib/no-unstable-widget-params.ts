// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

/**
 * @file Rule to flag unstable inline references (functions, `.bind()`, `new`,
 * and optionally object/array literals) passed in `UI.Widget.widget()` /
 * `widgetConfig()` params or Lit `.prop=${...}` callback bindings.
 *
 * `WidgetDirective.update()` compares every entry in `widgetParams` with `!==`
 * and calls `widget.requestUpdate()` whenever any reference changes. Fresh
 * inline values therefore trigger redundant child widget re-renders on every
 * parent render.
 */

import type {TSESTree} from '@typescript-eslint/utils';
import * as path from 'node:path';

import {isLitHtmlTemplateCall} from './utils/lit.ts';
import {createRule} from './utils/ruleCreator.ts';

type FindingMessageIds =
    'unstableWidgetCallback'|'unstableWidgetNewInstance'|'unstableWidgetLiteral'|'unstableLitPropertyCallback';
type MessageIds = FindingMessageIds|'staleBurndownEntry';

interface RuleOption {
  checkLiterals?: boolean;
  checkNewExpressions?: boolean;
  checkLitPropertyCallbacks?: boolean;
  burndown?: string[];
}

type RuleOptions = [RuleOption];

interface Finding {
  node: TSESTree.Node;
  messageId: FindingMessageIds;
  data: {propName: string};
}

function isWidgetReceiver(node: TSESTree.Expression): boolean {
  if (node.type === 'Identifier') {
    return node.name === 'Widget';
  }
  if (node.type === 'MemberExpression' && !node.computed && node.property.type === 'Identifier') {
    return node.property.name === 'Widget';
  }
  return false;
}

function isWidgetParamsCall(node: TSESTree.CallExpression): boolean {
  const {callee} = node;
  if (callee.type === 'Identifier') {
    return callee.name === 'widget' || callee.name === 'widgetConfig';
  }
  if (callee.type === 'MemberExpression' && !callee.computed && callee.property.type === 'Identifier') {
    return (callee.property.name === 'widget' || callee.property.name === 'widgetConfig') &&
        isWidgetReceiver(callee.object);
  }
  return false;
}

function isBindCall(node: TSESTree.Node): boolean {
  return node.type === 'CallExpression' && node.callee.type === 'MemberExpression' && !node.callee.computed &&
      node.callee.property.type === 'Identifier' && node.callee.property.name === 'bind';
}

function unwrapExpression(node: TSESTree.Expression): TSESTree.Expression {
  let current: TSESTree.Expression = node;
  while (true) {
    if (current.type === 'TSAsExpression' || current.type === 'TSSatisfiesExpression' ||
        current.type === 'TSNonNullExpression' || current.type === 'TSTypeAssertion' ||
        current.type === 'ChainExpression') {
      current = current.expression;
    } else {
      return current;
    }
  }
}

function isAttrNameChar(ch: string): boolean {
  return /[A-Za-z0-9_.:@?-]/.test(ch);
}

/**
 * Finds unquoted `.prop=${expr}` and single-expression quoted `.prop="${expr}"`
 * / `.prop='${expr}'` bindings in opening tags while ignoring HTML comments,
 * text nodes, `.prop=` text inside other quoted attribute values, and
 * multi-part interpolated quoted values.
 */
function findLitPropertyBindings(node: TSESTree.TaggedTemplateExpression):
    Array<{propName: string, expression: TSESTree.Expression}> {
  const {quasis, expressions} = node.quasi;
  const bindings: Array<{propName: string, expression: TSESTree.Expression}> = [];

  let inComment = false;
  let inTag = false;
  let quote: '"'|'\''|null = null;
  let currentAttrName = '';
  let waitingForAttrValue = false;
  let quotedAttrJustOpened = false;

  for (let q = 0; q < expressions.length; q++) {
    const text = quasis[q]?.value.raw ?? '';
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
        quotedAttrJustOpened = false;
        if (text[i] === quote) {
          quote = null;
          currentAttrName = '';
          waitingForAttrValue = false;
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
          currentAttrName = '';
          waitingForAttrValue = false;
          i += 2;
          while (i < text.length && /[A-Za-z0-9_:-]/.test(text[i])) {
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
        currentAttrName = '';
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
          waitingForAttrValue = false;
          quotedAttrJustOpened = true;
          i++;
          continue;
        }
        // Unquoted static attribute value; advance until whitespace or `>`.
        waitingForAttrValue = false;
        currentAttrName = '';
        while (i < text.length && !/[\s>]/.test(text[i])) {
          i++;
        }
        continue;
      }

      if (/\s/.test(ch)) {
        i++;
        continue;
      }

      if (ch === '=') {
        waitingForAttrValue = Boolean(currentAttrName);
        i++;
        continue;
      }

      if (isAttrNameChar(ch)) {
        const start = i;
        while (i < text.length && isAttrNameChar(text[i])) {
          i++;
        }
        currentAttrName = text.slice(start, i);
        continue;
      }

      currentAttrName = '';
      i++;
    }

    if (inTag && !inComment) {
      const isUnquotedBinding = quote === null && waitingForAttrValue;
      const isQuotedBinding =
          quote !== null && quotedAttrJustOpened && (quasis[q + 1]?.value.raw.startsWith(quote) ?? false);
      if (isUnquotedBinding || isQuotedBinding) {
        if (currentAttrName.startsWith('.') && currentAttrName.length > 1) {
          bindings.push({propName: currentAttrName, expression: expressions[q]});
        }
        waitingForAttrValue = false;
        if (isUnquotedBinding) {
          currentAttrName = '';
        }
      }
    }
    quotedAttrJustOpened = false;
  }

  return bindings;
}

export default createRule<RuleOptions, MessageIds>({
  name: 'no-unstable-widget-params',
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow fresh inline closures, `.bind()`, `new`, or literals in `widget()` params and Lit ' +
          '`.prop` callback bindings that defeat `!==` change detection.',
      category: 'Possible Errors',
    },
    messages: {
      unstableWidgetCallback: 'Avoid creating a new function in `widget()` params (`{{propName}}`). ' +
          '`WidgetDirective` compares params with `!==`, so a fresh closure triggers ' +
          '`requestUpdate()` on every render. Pass a stable method or bound field instead.',
      unstableWidgetNewInstance: 'Avoid allocating `new ...` inline in `widget()` params (`{{propName}}`). ' +
          '`WidgetDirective` compares params with `!==`, so a fresh instance triggers ' +
          '`requestUpdate()` on every render.',
      unstableWidgetLiteral:
          'Avoid creating a new object/array literal inline in `widget()` params (`{{propName}}`). ' +
          '`WidgetDirective` compares params with `!==`, so a fresh literal triggers ' +
          '`requestUpdate()` on every render.',
      unstableLitPropertyCallback: 'Avoid creating a new function in a Lit `.prop` binding (`{{propName}}`). ' +
          'A fresh function defeats reference-equality checks (`===` / `Object.is`) in the target setter; ' +
          'pass a stable callback or use an `@event` listener.',
      staleBurndownEntry: '\'{{file}}\' has no unstable widget params or Lit property callbacks anymore. ' +
          'Remove it from the \'burndown\' list of \'@devtools/no-unstable-widget-params\' in eslint.config.mjs.',
    },
    schema: [
      {
        type: 'object',
        properties: {
          checkLiterals: {type: 'boolean'},
          checkNewExpressions: {type: 'boolean'},
          checkLitPropertyCallbacks: {type: 'boolean'},
          burndown: {
            type: 'array',
            items: {type: 'string'},
          },
        },
        additionalProperties: false,
      },
    ],
  },
  defaultOptions: [
    {
      checkLiterals: false,
      checkNewExpressions: true,
      checkLitPropertyCallbacks: true,
    },
  ],
  create(context, [options]) {
    const checkLiterals = Boolean(options.checkLiterals);
    const checkNewExpressions = options.checkNewExpressions ?? true;
    const checkLitPropertyCallbacks = options.checkLitPropertyCallbacks ?? true;
    const burndownSet = new Set(
        (options.burndown ??
         []).map(entry => path.relative(context.cwd, path.resolve(context.cwd, entry)).replaceAll('\\', '/')),
    );
    const relPath = path.relative(context.cwd, path.resolve(context.cwd, context.filename)).replaceAll('\\', '/');
    const isBurndownFile = burndownSet.has(relPath);
    const findings: Finding[] = [];

    function checkWidgetParamValue(expr: TSESTree.Expression, propName: string): void {
      const node = unwrapExpression(expr);
      if (node.type === 'ConditionalExpression') {
        checkWidgetParamValue(node.consequent, propName);
        checkWidgetParamValue(node.alternate, propName);
        return;
      }
      if (node.type === 'LogicalExpression') {
        checkWidgetParamValue(node.left, propName);
        checkWidgetParamValue(node.right, propName);
        return;
      }
      if (node.type === 'ArrowFunctionExpression' || node.type === 'FunctionExpression' || isBindCall(node)) {
        findings.push({
          node,
          messageId: 'unstableWidgetCallback',
          data: {propName},
        });
        return;
      }
      if (checkNewExpressions && node.type === 'NewExpression') {
        findings.push({
          node,
          messageId: 'unstableWidgetNewInstance',
          data: {propName},
        });
        return;
      }
      if (checkLiterals && (node.type === 'ObjectExpression' || node.type === 'ArrayExpression')) {
        findings.push({
          node,
          messageId: 'unstableWidgetLiteral',
          data: {propName},
        });
      }
    }

    function checkLitPropertyCallback(expr: TSESTree.Expression, propName: string): void {
      const node = unwrapExpression(expr);
      if (node.type === 'ConditionalExpression') {
        checkLitPropertyCallback(node.consequent, propName);
        checkLitPropertyCallback(node.alternate, propName);
        return;
      }
      if (node.type === 'LogicalExpression') {
        checkLitPropertyCallback(node.left, propName);
        checkLitPropertyCallback(node.right, propName);
        return;
      }
      if (node.type === 'ArrowFunctionExpression' || node.type === 'FunctionExpression' || isBindCall(node)) {
        findings.push({
          node,
          messageId: 'unstableLitPropertyCallback',
          data: {propName},
        });
      }
    }

    function checkWidgetParamsObject(expr: TSESTree.Expression): void {
      const node = unwrapExpression(expr);
      if (node.type === 'ConditionalExpression') {
        checkWidgetParamsObject(node.consequent);
        checkWidgetParamsObject(node.alternate);
        return;
      }
      if (node.type === 'LogicalExpression') {
        checkWidgetParamsObject(node.left);
        checkWidgetParamsObject(node.right);
        return;
      }
      if (node.type !== 'ObjectExpression') {
        return;
      }
      for (const prop of node.properties) {
        if (prop.type !== 'Property') {
          continue;
        }
        const propName = !prop.computed && prop.key.type === 'Identifier' ?
            prop.key.name :
            (prop.key.type === 'Literal' ? String(prop.key.value) : '<computed>');
        if (prop.value.type !== 'ObjectPattern' && prop.value.type !== 'ArrayPattern' &&
            prop.value.type !== 'AssignmentPattern' && prop.value.type !== 'TSEmptyBodyFunctionExpression') {
          checkWidgetParamValue(prop.value, propName);
        }
      }
    }

    return {
      CallExpression(node: TSESTree.CallExpression) {
        if (!isWidgetParamsCall(node) || node.arguments.length < 2) {
          return;
        }
        const rawParamsArg = node.arguments[1];
        if (rawParamsArg.type === 'SpreadElement') {
          return;
        }
        checkWidgetParamsObject(rawParamsArg);
      },

      TaggedTemplateExpression(node: TSESTree.TaggedTemplateExpression) {
        if (!checkLitPropertyCallbacks || !isLitHtmlTemplateCall(node)) {
          return;
        }
        for (const {propName, expression} of findLitPropertyBindings(node)) {
          checkLitPropertyCallback(expression, propName);
        }
      },

      'Program:exit'(program: TSESTree.Program) {
        if (isBurndownFile) {
          if (findings.length === 0) {
            context.report({node: program, messageId: 'staleBurndownEntry', data: {file: relPath}});
          }
          return;
        }
        for (const finding of findings) {
          context.report(finding);
        }
      },
    };
  },
});

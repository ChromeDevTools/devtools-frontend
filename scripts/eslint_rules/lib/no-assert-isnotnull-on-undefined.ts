// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {
  AST_NODE_TYPES,
  ESLintUtils,
  type ParserServicesWithTypeInformation,
  type TSESTree,
} from '@typescript-eslint/utils';
import {type Type, TypeFlags} from 'typescript';

import {createRule} from './utils/ruleCreator.ts';

function isAssertIsNotNull(callee: TSESTree.Expression): callee is TSESTree.MemberExpression&{
  property: TSESTree.Identifier,
}
{
  return callee.type === AST_NODE_TYPES.MemberExpression && !callee.computed &&
      callee.object.type === AST_NODE_TYPES.Identifier && callee.object.name === 'assert' &&
      callee.property.type === AST_NODE_TYPES.Identifier && callee.property.name === 'isNotNull';
}

function includesUndefined(type: Type): boolean {
  if (type.isUnion()) {
    return type.types.some(includesUndefined);
  }
  return (type.flags & (TypeFlags.Undefined | TypeFlags.Void)) !== 0;
}

export default createRule({
  name: 'no-assert-isnotnull-on-undefined',
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow `assert.isNotNull(x)` when `x` can be `undefined`.',
      category: 'Possible Errors',
    },
    messages: {
      useAssertExists: '`assert.isNotNull()` passes for `undefined`, but this value can be `undefined`. ' +
          'Use `assert.exists()` to check for both `null` and `undefined`.',
    },
    fixable: 'code',
    schema: [],  // no options
  },
  defaultOptions: [],
  create(context) {
    let parserServices: ParserServicesWithTypeInformation|undefined;

    return {
      CallExpression(node) {
        if (!isAssertIsNotNull(node.callee) || node.arguments.length === 0) {
          return;
        }
        const [argument] = node.arguments;
        if (argument.type === AST_NODE_TYPES.SpreadElement) {
          return;
        }
        parserServices ??= ESLintUtils.getParserServices(context);
        const type = parserServices.getTypeAtLocation(argument);
        if (!includesUndefined(type)) {
          return;
        }
        const {property} = node.callee;
        context.report({
          node: property,
          messageId: 'useAssertExists',
          fix: fixer => fixer.replaceText(property, 'exists'),
        });
      },
    };
  },
});

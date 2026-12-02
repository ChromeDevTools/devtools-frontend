// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {AST_NODE_TYPES, type TSESTree} from '@typescript-eslint/utils';

import {createRule} from './utils/ruleCreator.ts';

function isDescribeWithEnvironment(callee: TSESTree.Expression): boolean {
  if (callee.type === AST_NODE_TYPES.Identifier) {
    return callee.name === 'describeWithEnvironment';
  }
  // describeWithEnvironment.only(...) and describeWithEnvironment.skip(...)
  return callee.type === AST_NODE_TYPES.MemberExpression && callee.object.type === AST_NODE_TYPES.Identifier &&
      callee.object.name === 'describeWithEnvironment';
}

export default createRule({
  name: 'no-describe-with-environment',
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Disallow `describeWithEnvironment` in unit tests.',
      category: 'Best Practices',
    },
    messages: {
      noDescribeWithEnvironment: '`describeWithEnvironment` initializes all DevTools singletons and settings. ' +
          'Use `describe` with a `TestUniverse` and granular hooks (`setupLocaleHooks()`, `setupSettingsHooks()`, ' +
          '`setupRuntimeHooks()`) instead.',
    },
    schema: [],  // no options
  },
  defaultOptions: [],
  create(context) {
    return {
      CallExpression(node) {
        if (isDescribeWithEnvironment(node.callee)) {
          context.report({
            node: node.callee,
            messageId: 'noDescribeWithEnvironment',
          });
        }
      },
    };
  },
});

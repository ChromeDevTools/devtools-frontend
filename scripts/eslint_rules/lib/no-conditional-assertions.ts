// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {AST_NODE_TYPES, type TSESTree} from '@typescript-eslint/utils';

import {createRule} from './utils/ruleCreator.ts';

const TEST_FUNCTION_NAMES = new Set(['it', 'itScreenshot']);

function isAssertFailCall(node: TSESTree.Expression): boolean {
  return node.type === AST_NODE_TYPES.CallExpression && node.callee.type === AST_NODE_TYPES.MemberExpression &&
      !node.callee.computed && node.callee.object.type === AST_NODE_TYPES.Identifier &&
      node.callee.object.name === 'assert' && node.callee.property.type === AST_NODE_TYPES.Identifier &&
      node.callee.property.name === 'fail';
}

function isAssertionCall(node: TSESTree.CallExpression): boolean {
  const {callee} = node;
  if (callee.type === AST_NODE_TYPES.Identifier) {
    return callee.name === 'assert';
  }
  if (callee.type !== AST_NODE_TYPES.MemberExpression || callee.computed ||
      callee.property.type !== AST_NODE_TYPES.Identifier) {
    return false;
  }
  if (callee.object.type === AST_NODE_TYPES.Identifier && callee.object.name === 'assert') {
    // `if (!x) { assert.fail(...); }` is an explicit failure guard, not a skipped assertion.
    return callee.property.name !== 'fail';
  }
  if (callee.object.type === AST_NODE_TYPES.MemberExpression && !callee.object.computed &&
      callee.object.object.type === AST_NODE_TYPES.Identifier && callee.object.object.name === 'sinon' &&
      callee.object.property.type === AST_NODE_TYPES.Identifier && callee.object.property.name === 'assert') {
    return callee.property.name !== 'fail';
  }
  return false;
}

function isTestCall(node: TSESTree.CallExpression): boolean {
  const {callee} = node;
  if (callee.type === AST_NODE_TYPES.Identifier) {
    return TEST_FUNCTION_NAMES.has(callee.name);
  }
  if (callee.type === AST_NODE_TYPES.MemberExpression && !callee.computed &&
      callee.object.type === AST_NODE_TYPES.Identifier) {
    return TEST_FUNCTION_NAMES.has(callee.object.name);
  }
  return false;
}

function branchUnconditionallyTerminates(stmt: TSESTree.Statement): boolean {
  const statements = stmt.type === AST_NODE_TYPES.BlockStatement ? stmt.body : [stmt];
  if (statements.length === 0) {
    return false;
  }
  const last = statements[statements.length - 1];
  if (last.type === AST_NODE_TYPES.ThrowStatement) {
    return true;
  }
  if (last.type === AST_NODE_TYPES.ExpressionStatement && isAssertFailCall(last.expression)) {
    return true;
  }
  return false;
}

export default createRule({
  name: 'no-conditional-assertions',
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow `assert` / `sinon.assert` calls inside `if` branches in unit tests.',
      category: 'Possible Errors',
    },
    messages: {
      conditionalAssertion:
          'Avoid wrapping assertions inside `if` statements in tests; if the condition is false the assertion is ' +
          'silently skipped. Assert the precondition unconditionally (for example with `assert.exists(...)` or ' +
          '`assert.isOk(...)`) before asserting on the value.',
    },
    schema: [],
  },
  defaultOptions: [],
  create(context) {
    return {
      CallExpression(node) {
        if (!isAssertionCall(node)) {
          return;
        }
        let inConditionalBranch = false;
        let current: TSESTree.Node = node;
        while (current.parent) {
          const parent: TSESTree.Node = current.parent;
          if (parent.type === AST_NODE_TYPES.IfStatement) {
            if (parent.consequent === current &&
                !(parent.alternate && branchUnconditionallyTerminates(parent.alternate))) {
              inConditionalBranch = true;
            } else if (parent.alternate === current && !branchUnconditionallyTerminates(parent.consequent)) {
              inConditionalBranch = true;
            }
          }
          if (parent.type === AST_NODE_TYPES.FunctionExpression ||
              parent.type === AST_NODE_TYPES.ArrowFunctionExpression) {
            if (inConditionalBranch && parent.parent?.type === AST_NODE_TYPES.CallExpression &&
                isTestCall(parent.parent)) {
              context.report({
                node,
                messageId: 'conditionalAssertion',
              });
            }
            return;
          }
          if (parent.type === AST_NODE_TYPES.FunctionDeclaration) {
            return;
          }
          current = parent;
        }
      },
    };
  },
});

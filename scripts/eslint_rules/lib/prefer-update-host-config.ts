// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import type {TSESTree} from '@typescript-eslint/utils';

import {createRule} from './utils/ruleCreator.ts';

type Node = TSESTree.Node;

function isHostConfig(node: TSESTree.MemberExpression): boolean {
  const {object, property} = node;
  return !node.computed && property.type === 'Identifier' && property.name === 'hostConfig' &&
      object.type === 'MemberExpression' && !object.computed && object.property.type === 'Identifier' &&
      object.property.name === 'Runtime' && object.object.type === 'Identifier' && object.object.name === 'Root';
}

/**
 * True for `Root.Runtime.hostConfig` and any member chain below it, such as
 * `Root.Runtime.hostConfig.foo` or `Root.Runtime.hostConfig.foo.enabled`.
 */
function refersToHostConfig(node: Node): boolean {
  let current: Node = node;
  while (current.type === 'MemberExpression' || current.type === 'TSNonNullExpression') {
    if (current.type === 'MemberExpression' && isHostConfig(current)) {
      return true;
    }
    current = current.type === 'MemberExpression' ? current.object : current.expression;
  }
  return false;
}

export default createRule({
  name: 'prefer-update-host-config',
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow mutating `Root.Runtime.hostConfig` directly in tests; use `updateHostConfig()`.',
      category: 'Possible Errors',
    },
    messages: {
      directMutation:
          'Do not mutate `Root.Runtime.hostConfig` directly in tests. Call `updateHostConfig({...})` from ' +
          '`testing/EnvironmentHelpers.js`. Host config is reset before every Karma unit test and by ' +
          '`setupRuntimeHooks()`, so no manual save/restore is needed.',
    },
    schema: [],
  },
  defaultOptions: [],
  create: function(context) {
    function report(node: Node): void {
      context.report({node, messageId: 'directMutation'});
    }
    return {
      AssignmentExpression(node) {
        if (refersToHostConfig(node.left)) {
          report(node);
        }
      },
      UpdateExpression(node) {
        if (refersToHostConfig(node.argument)) {
          report(node);
        }
      },
      UnaryExpression(node) {
        if (node.operator === 'delete' && refersToHostConfig(node.argument)) {
          report(node);
        }
      },
      CallExpression(node) {
        const {callee} = node;
        if (callee.type === 'MemberExpression' && !callee.computed && callee.object.type === 'Identifier' &&
            callee.object.name === 'Object' && callee.property.type === 'Identifier' &&
            callee.property.name === 'assign' && node.arguments.length > 0 && refersToHostConfig(node.arguments[0])) {
          report(node);
        }
      },
    };
  },
});

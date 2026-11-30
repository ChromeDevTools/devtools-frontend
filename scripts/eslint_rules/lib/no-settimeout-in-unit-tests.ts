// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {AST_NODE_TYPES, type TSESTree} from '@typescript-eslint/utils';

import {createRule} from './utils/ruleCreator.ts';

type FunctionNode = TSESTree.ArrowFunctionExpression|TSESTree.FunctionExpression;

const GLOBAL_OBJECTS = new Set(['window', 'globalThis', 'self']);

function isFunction(node: TSESTree.Node|undefined|null): node is FunctionNode {
  return node?.type === AST_NODE_TYPES.ArrowFunctionExpression || node?.type === AST_NODE_TYPES.FunctionExpression;
}

/** Matches `setTimeout(...)`, `window.setTimeout(...)` and `globalThis.setTimeout(...)`. */
function isSetTimeoutCall(node: TSESTree.CallExpression): boolean {
  const {callee} = node;
  if (callee.type === AST_NODE_TYPES.Identifier) {
    return callee.name === 'setTimeout';
  }
  return callee.type === AST_NODE_TYPES.MemberExpression && !callee.computed &&
      callee.object.type === AST_NODE_TYPES.Identifier && GLOBAL_OBJECTS.has(callee.object.name) &&
      callee.property.type === AST_NODE_TYPES.Identifier && callee.property.name === 'setTimeout';
}

/**
 * Returns the name of the function that the `setTimeout` callback resolves to:
 * `setTimeout(resolve, ...)` and `setTimeout(() => resolve(), ...)` both
 * return `'resolve'`.
 */
function getResolvedCallbackName(callback: TSESTree.Node|undefined): string|null {
  if (!callback) {
    return null;
  }
  if (callback.type === AST_NODE_TYPES.Identifier) {
    return callback.name;
  }
  if (!isFunction(callback)) {
    return null;
  }
  let body: TSESTree.Node = callback.body;
  if (body.type === AST_NODE_TYPES.BlockStatement) {
    if (body.body.length !== 1 || body.body[0].type !== AST_NODE_TYPES.ExpressionStatement) {
      return null;
    }
    body = body.body[0].expression;
  }
  if (body.type === AST_NODE_TYPES.CallExpression && body.callee.type === AST_NODE_TYPES.Identifier) {
    return body.callee.name;
  }
  return null;
}

/** Returns true if `fn` is the executor passed to `new Promise(...)`. */
function isPromiseExecutor(fn: FunctionNode): boolean {
  const parent = fn.parent;
  return parent?.type === AST_NODE_TYPES.NewExpression && parent.arguments[0] === fn &&
      parent.callee.type === AST_NODE_TYPES.Identifier && parent.callee.name === 'Promise';
}

export default createRule({
  name: 'no-settimeout-in-unit-tests',
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow waiting on wall-clock `setTimeout` delays in unit tests.',
      category: 'Possible Errors',
    },
    messages: {
      noSetTimeoutPromise:
          'Do not wait on `new Promise(r => setTimeout(r, ...))` in unit tests. Await a deterministic signal instead ' +
          '(e.g. `await widget.updateComplete`, `await UI.Widget.Widget.allUpdatesComplete`, `await view.nextInput`, ' +
          '`await expectCall(stub)`, `getEventPromise(...)` or `await raf()`), or use `sinon.useFakeTimers()`.',
    },
    schema: [],  // no options
  },
  defaultOptions: [],
  create(context) {
    return {
      CallExpression(node) {
        if (!isSetTimeoutCall(node)) {
          return;
        }
        const resolveName = getResolvedCallbackName(node.arguments[0]);
        if (!resolveName) {
          return;
        }

        // Find the closest enclosing function and check that it is the
        // `new Promise(resolve => ...)` executor whose `resolve` parameter is
        // handed to `setTimeout`.
        let current: TSESTree.Node|undefined = node.parent;
        while (current && !isFunction(current)) {
          current = current.parent;
        }
        if (!current || !isFunction(current) || !isPromiseExecutor(current)) {
          return;
        }
        const resolveParam = current.params[0];
        if (resolveParam?.type !== AST_NODE_TYPES.Identifier || resolveParam.name !== resolveName) {
          return;
        }

        context.report({
          node: current.parent,
          messageId: 'noSetTimeoutPromise',
        });
      },
    };
  },
});

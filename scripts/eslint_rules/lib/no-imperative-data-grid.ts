// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {AST_NODE_TYPES, type TSESTree} from '@typescript-eslint/utils';

import {createRule} from './utils/ruleCreator.ts';

const IMPERATIVE_DATA_GRID_CLASSES = new Set(['DataGridImpl', 'SortableDataGrid', 'ViewportDataGrid']);

function getClassName(expression: TSESTree.Expression|TSESTree.LeftHandSideExpression|null): string|null {
  if (!expression) {
    return null;
  }
  if (expression.type === AST_NODE_TYPES.Identifier) {
    return expression.name;
  }
  if (expression.type === AST_NODE_TYPES.MemberExpression && !expression.computed &&
      expression.property.type === AST_NODE_TYPES.Identifier) {
    return expression.property.name;
  }
  return null;
}

export default createRule({
  name: 'no-imperative-data-grid',
  meta: {
    type: 'problem',
    docs: {
      description:
          'Disallow constructing or subclassing the imperative legacy data grids outside of the data_grid component.',
      category: 'Possible Errors',
    },
    messages: {
      noImperativeDataGrid: 'Do not construct the imperative `{{className}}`. Render a declarative ' +
          '`<devtools-data-grid>` in the view function instead (see docs/ui_engineering.md).',
      noImperativeDataGridSubclass: 'Do not subclass the imperative `{{className}}`. Render a declarative ' +
          '`<devtools-data-grid>` in the view function instead (see docs/ui_engineering.md).',
    },
    schema: [],  // no options
  },
  defaultOptions: [],
  create(context) {
    function checkSuperClass(node: TSESTree.ClassDeclaration|TSESTree.ClassExpression): void {
      const className = getClassName(node.superClass);
      if (!className || !IMPERATIVE_DATA_GRID_CLASSES.has(className)) {
        return;
      }
      context.report({
        node: node.superClass ?? node,
        messageId: 'noImperativeDataGridSubclass',
        data: {className},
      });
    }

    return {
      ClassDeclaration: checkSuperClass,
      ClassExpression: checkSuperClass,
      NewExpression(node) {
        const className = getClassName(node.callee);
        if (!className || !IMPERATIVE_DATA_GRID_CLASSES.has(className)) {
          return;
        }
        context.report({
          node,
          messageId: 'noImperativeDataGrid',
          data: {className},
        });
      },
    };
  },
});

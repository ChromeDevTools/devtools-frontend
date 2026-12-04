// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
/**
 * @file Rule to forbid declaring empty or `undefined` `ViewOutput`/`Output`
 * type aliases or interfaces, typing a stateless UI.Widget view function's
 * `output` parameter as `object` / `{}` / an empty output type, or passing an
 * empty object literal `{}` as the `output` argument to `this.#view(...)` /
 * `DEFAULT_VIEW(...)`.
 */
import type {TSESTree} from '@typescript-eslint/utils';

import {
  isViewCallCallee,
  isViewFunction,
  isViewFunctionType,
} from './utils/lit.ts';
import {createRule} from './utils/ruleCreator.ts';

type MessageIds = 'noEmptyViewOutputType'|'noEmptyViewOutputArgument'|'noEmptyViewOutputDeclaration';
type RuleOptions = [];

function isViewOutputTypeName(name: string): boolean {
  return name.endsWith('ViewOutput') || name === 'Output';
}

function isEmptyOutputTypeNode(node: TSESTree.TypeNode, emptyViewOutputNames: ReadonlySet<string>): boolean {
  if (node.type === 'TSObjectKeyword') {
    return true;
  }
  if (node.type === 'TSTypeLiteral' && node.members.length === 0) {
    return true;
  }
  if (node.type === 'TSTypeReference' && node.typeName.type === 'Identifier') {
    if (emptyViewOutputNames.has(node.typeName.name)) {
      return true;
    }
    if (node.typeName.name === 'Record') {
      const typeArgs = node.typeArguments?.params;
      if (typeArgs?.length === 2 && typeArgs[1].type === 'TSNeverKeyword') {
        return true;
      }
    }
  }
  return false;
}

export default createRule<RuleOptions, MessageIds>({
  name: 'no-empty-view-output',
  meta: {
    type: 'problem',
    docs: {
      description:
          'Forbid declaring empty or `undefined` `ViewOutput`/`Output` types, typing a stateless UI.Widget view function\'s `output` parameter as an empty object or alias type, or passing `{}` as the `output` argument; inline `output: undefined` instead.',
      category: 'Possible Errors',
      requiresTypeChecking: true,
    },
    messages: {
      noEmptyViewOutputType:
          'Stateless view functions with no outputs must inline `undefined` as the `output` parameter type instead of an empty or aliased output type.',
      noEmptyViewOutputArgument:
          'Pass `undefined` instead of an empty object literal `{}` as the `output` argument to a view function.',
      noEmptyViewOutputDeclaration:
          'Do not declare an empty or `undefined` `{{name}}` type; inline `output: undefined` directly in the view function signature (`type View = (input: ViewInput, output: undefined, target: HTMLElement) => void`).',
    },
    fixable: 'code',
    schema: [],
  },
  defaultOptions: [],
  create: function(context) {
    const emptyViewOutputNames = new Set<string>();
    const nonEmptyViewOutputNames = new Set<string>();
    const parserServices = context.sourceCode.parserServices;

    function isCalleeExpectingNonEmptyViewOutput(callee: TSESTree.Expression): boolean {
      if (parserServices?.program && parserServices.esTreeNodeToTSNodeMap) {
        const checker = parserServices.program.getTypeChecker();
        const tsNode = parserServices.esTreeNodeToTSNodeMap.get(callee);
        if (tsNode) {
          const calleeType = checker.getTypeAtLocation(tsNode);
          const signatures = calleeType.getCallSignatures();
          if (signatures.length > 0 && signatures[0].parameters.length >= 2) {
            const secondParamType = checker.getTypeOfSymbolAtLocation(signatures[0].parameters[1], tsNode);
            return secondParamType.getProperties().length > 0;
          }
        }
      }
      return nonEmptyViewOutputNames.size > 0;
    }

    function checkViewFunctionOutputParameter(
        node: TSESTree.TSFunctionType|TSESTree.ArrowFunctionExpression|TSESTree.FunctionDeclaration|
        TSESTree.FunctionExpression,
        ): void {
      if (!isViewFunctionType(node) && !isViewFunction(node)) {
        return;
      }
      const outputParam = node.params[1];
      if (outputParam.type !== 'Identifier') {
        return;
      }
      const outputType = outputParam.typeAnnotation?.typeAnnotation;
      if (!outputType || !isEmptyOutputTypeNode(outputType, emptyViewOutputNames)) {
        return;
      }
      context.report({
        node: outputType,
        messageId: 'noEmptyViewOutputType',
        fix(fixer) {
          return fixer.replaceText(outputType, 'undefined');
        },
      });
    }

    return {
      Program(programNode) {
        for (const stmt of programNode.body) {
          const decl = stmt.type === 'ExportNamedDeclaration' ? stmt.declaration : stmt;
          if (!decl) {
            continue;
          }
          if (decl.type === 'TSInterfaceDeclaration' && isViewOutputTypeName(decl.id.name)) {
            if (decl.body.body.length === 0 && (!decl.extends || decl.extends.length === 0)) {
              emptyViewOutputNames.add(decl.id.name);
              context.report({
                node: decl,
                messageId: 'noEmptyViewOutputDeclaration',
                data: {name: decl.id.name},
              });
            } else {
              nonEmptyViewOutputNames.add(decl.id.name);
            }
          } else if (decl.type === 'TSTypeAliasDeclaration' && isViewOutputTypeName(decl.id.name)) {
            if (decl.typeAnnotation.type === 'TSUndefinedKeyword' ||
                isEmptyOutputTypeNode(decl.typeAnnotation, emptyViewOutputNames)) {
              emptyViewOutputNames.add(decl.id.name);
              context.report({
                node: decl,
                messageId: 'noEmptyViewOutputDeclaration',
                data: {name: decl.id.name},
              });
            } else {
              nonEmptyViewOutputNames.add(decl.id.name);
            }
          }
        }
      },
      TSFunctionType: checkViewFunctionOutputParameter,
      ArrowFunctionExpression: checkViewFunctionOutputParameter,
      FunctionDeclaration: checkViewFunctionOutputParameter,
      FunctionExpression: checkViewFunctionOutputParameter,
      CallExpression(node) {
        if (node.arguments.length !== 3 || !isViewCallCallee(node.callee)) {
          return;
        }
        const outputArg = node.arguments[1];
        if (outputArg.type !== 'ObjectExpression' || outputArg.properties.length !== 0) {
          return;
        }
        if (isCalleeExpectingNonEmptyViewOutput(node.callee)) {
          return;
        }
        context.report({
          node: outputArg,
          messageId: 'noEmptyViewOutputArgument',
          fix(fixer) {
            return fixer.replaceText(outputArg, 'undefined');
          },
        });
      },
    };
  },
});

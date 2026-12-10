// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {createRule} from './utils/ruleCreator.ts';

type MessageIds = 'missingAnnotation';

export default createRule<unknown[], MessageIds>({
  name: 'require-parsed-arguments',
  meta: {
    type: 'problem',
    fixable: 'code',
    docs: {
      description: 'Ensure defineTool and definePageTool callbacks are type-annotated with ParsedArguments',
    },
    schema: [],
    messages: {
      missingAnnotation: 'The callback to {{name}} must specify its argument type as ParsedArguments.',
    },
  },
  defaultOptions: [],
  create(context) {
    return {
      CallExpression(node) {
        if (node.callee.type === 'Identifier' &&
            (node.callee.name === 'defineTool' || node.callee.name === 'definePageTool')) {
          const arg = node.arguments[0];
          if (arg && (arg.type === 'ArrowFunctionExpression' || arg.type === 'FunctionExpression')) {
            if (arg.params.length > 0) {
              const firstParam = arg.params[0];
              if ('typeAnnotation' in firstParam && firstParam.typeAnnotation?.type === 'TSTypeAnnotation') {
                const typeRef = firstParam.typeAnnotation.typeAnnotation;
                if (typeRef.type === 'TSTypeReference' && typeRef.typeName.type === 'Identifier' &&
                    typeRef.typeName.name === 'ParsedArguments') {
                  return;
                }
              }

              context.report({
                node: arg,
                messageId: 'missingAnnotation',
                data: {
                  name: node.callee.name,
                },
                fix(fixer) {
                  const sourceCode = context.sourceCode;
                  const paramToken = sourceCode.getFirstToken(firstParam);
                  const beforeParamToken = paramToken ? sourceCode.getTokenBefore(paramToken) : null;

                  const hasParens = Boolean(
                      beforeParamToken && beforeParamToken.value === '(' && beforeParamToken.range[0] >= arg.range[0],
                  );

                  let paramName: string;
                  if (firstParam.type === 'Identifier') {
                    paramName = firstParam.name;
                  } else if (firstParam.type === 'AssignmentPattern') {
                    const left = sourceCode.getText(firstParam.left);
                    const right = sourceCode.getText(firstParam.right);
                    const output = `${left}: ParsedArguments = ${right}`;
                    return fixer.replaceText(firstParam, hasParens ? output : `(${output})`);
                  } else {
                    const text = sourceCode.getText(firstParam);
                    paramName = text.split(':')[0].trim();
                  }

                  const output = `${paramName}: ParsedArguments`;
                  return fixer.replaceText(firstParam, hasParens ? output : `(${output})`);
                },
              });
            }
          }
        }
      },
    };
  },
});

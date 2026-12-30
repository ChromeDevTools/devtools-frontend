// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import type {TSESLint, TSESTree} from '@typescript-eslint/utils';

import {createRule} from './utils/ruleCreator.ts';

function isCustomElementsObject(node: TSESTree.Expression|TSESTree.PrivateIdentifier): boolean {
  const target = node.type === 'ChainExpression' ? node.expression : node;
  if (target.type === 'Identifier') {
    return target.name === 'customElements';
  }
  if (target.type === 'MemberExpression' && !target.computed && target.object.type === 'Identifier' &&
      (target.object.name === 'window' || target.object.name === 'globalThis') &&
      target.property.type === 'Identifier' && target.property.name === 'customElements') {
    return true;
  }
  return false;
}

function isCustomElementsDefineCall(node: TSESTree.CallExpression): boolean {
  const {callee} = node;
  return callee.type === 'MemberExpression' && !callee.computed && callee.property.type === 'Identifier' &&
      callee.property.name === 'define' && isCustomElementsObject(callee.object);
}

function getStaticStringValue(node: TSESTree.Node): string|undefined {
  if (node.type === 'Literal' && typeof node.value === 'string') {
    return node.value;
  }
  if (node.type === 'TemplateLiteral' && node.expressions.length === 0 && node.quasis.length === 1) {
    return node.quasis[0].value.cooked ?? undefined;
  }
  return undefined;
}

function getPropertyKeyName(prop: TSESTree.TSPropertySignature): string|undefined {
  if (!prop.computed && prop.key.type === 'Identifier') {
    return prop.key.name;
  }
  return getStaticStringValue(prop.key);
}

function getTopLevelStatement(node: TSESTree.Node): TSESTree.Node {
  let current: TSESTree.Node = node;
  while (current.parent && current.parent.type !== 'Program') {
    current = current.parent;
  }
  return current;
}

function formatTagKey(tagName: string): string {
  return `'${tagName.replaceAll('\\', '\\\\').replaceAll('\'', '\\\'')}'`;
}

function getLineIndent(sourceCode: Readonly<TSESLint.SourceCode>, line: number): string {
  const text = sourceCode.lines[line - 1] ?? '';
  const match = /^\s*/.exec(text);
  return match ? match[0] : '';
}

function buildInsertIntoExistingMapFix(
    fixer: TSESLint.RuleFixer,
    sourceCode: Readonly<TSESLint.SourceCode>,
    existingInterface: TSESTree.TSInterfaceDeclaration,
    entryText: string,
    ): TSESLint.RuleFix|TSESLint.RuleFix[]|null {
  const {body} = existingInterface;
  const openBrace = sourceCode.getFirstToken(body);
  const closeBrace = sourceCode.getLastToken(body);
  if (!openBrace || !closeBrace) {
    return null;
  }

  const interfaceIndent = getLineIndent(sourceCode, existingInterface.loc.start.line);
  const isSingleLine = openBrace.loc.start.line === closeBrace.loc.start.line;
  const closeBraceLine = sourceCode.lines[closeBrace.loc.start.line - 1] ?? '';
  const closeBraceOnOwnLine = closeBraceLine.slice(0, closeBrace.loc.start.column).trim() === '';

  if (body.body.length === 0) {
    const memberIndent = `${interfaceIndent}  `;
    if (!isSingleLine && closeBraceOnOwnLine) {
      const closeBraceLineStart = sourceCode.getIndexFromLoc({line: closeBrace.loc.start.line, column: 0});
      return fixer.insertTextBeforeRange([closeBraceLineStart, closeBraceLineStart], `${memberIndent}${entryText}\n`);
    }
    return fixer.insertTextBefore(closeBrace, `\n${memberIndent}${entryText}\n${interfaceIndent}`);
  }

  const lastMember = body.body[body.body.length - 1];
  const needsDelimiter = !/[;,]$/.test(sourceCode.getText(lastMember).trimEnd());
  const delimiterFixes = needsDelimiter ? [fixer.insertTextAfter(lastMember, ';')] : [];

  if (isSingleLine) {
    const hasTrailingSpace = /[ \t]$/.test(sourceCode.text.slice(openBrace.range[1], closeBrace.range[0]));
    const insertText = hasTrailingSpace ? `${entryText} ` : ` ${entryText}`;
    return [...delimiterFixes, fixer.insertTextBefore(closeBrace, insertText)];
  }

  const memberIndent = getLineIndent(sourceCode, lastMember.loc.start.line);
  if (closeBraceOnOwnLine) {
    const closeBraceLineStart = sourceCode.getIndexFromLoc({line: closeBrace.loc.start.line, column: 0});
    return [
      ...delimiterFixes,
      fixer.insertTextBeforeRange([closeBraceLineStart, closeBraceLineStart], `${memberIndent}${entryText}\n`),
    ];
  }

  const prevToken = sourceCode.getTokenBefore(closeBrace, {includeComments: true});
  if (needsDelimiter && (!prevToken || prevToken.range[1] <= lastMember.range[1])) {
    return fixer.insertTextAfter(lastMember, `;\n${memberIndent}${entryText}`);
  }
  const insertFix = prevToken ? fixer.insertTextAfter(prevToken, `\n${memberIndent}${entryText}`) :
                                fixer.insertTextBefore(closeBrace, `\n${memberIndent}${entryText}`);
  return [...delimiterFixes, insertFix];
}

function buildTagNameMapFix(
    fixer: TSESLint.RuleFixer,
    sourceCode: Readonly<TSESLint.SourceCode>,
    existingInterface: TSESTree.TSInterfaceDeclaration|undefined,
    sharedAnchorStatement: TSESTree.Node,
    entries: Array<{tagName: string, className: string}>,
    ): TSESLint.RuleFix|TSESLint.RuleFix[]|null {
  if (existingInterface) {
    const {tagName, className} = entries[0];
    const entryText = `${formatTagKey(tagName)}: ${className};`;
    return buildInsertIntoExistingMapFix(fixer, sourceCode, existingInterface, entryText);
  }
  const entryLines = entries.map(({tagName, className}) => `    ${formatTagKey(tagName)}: ${className};`).join('\n');
  return fixer.insertTextAfter(
      sharedAnchorStatement,
      `\n\ndeclare global {\n  interface HTMLElementTagNameMap {\n${entryLines}\n  }\n}`,
  );
}

export default createRule({
  name: 'enforce-custom-element-tag-name-map',
  meta: {
    type: 'problem',
    docs: {
      description: 'Enforce that customElements.define() calls declare a matching HTMLElementTagNameMap entry.',
      category: 'Possible Errors',
    },
    fixable: 'code',
    messages: {
      missingTagNameMapEntry: 'Custom element \'{{tagName}}\' must be declared in ' +
          '`declare global { interface HTMLElementTagNameMap { ... } }` in the same file.',
      wrongTagNameMapType: 'HTMLElementTagNameMap entry for \'{{tagName}}\' must reference `{{className}}`.',
    },
    schema: [],
  },
  defaultOptions: [],
  create(context) {
    const sourceCode = context.sourceCode;
    const defineCalls: Array<{
      callNode: TSESTree.CallExpression,
      tagName: string,
      classArg: TSESTree.CallExpressionArgument | undefined,
    }> = [];
    const tagNameMapEntries = new Map<string, TSESTree.TSPropertySignature>();
    const localClasses = new Map<string, {hasTypeParameters: boolean}>();
    let existingTagNameMapInterface: TSESTree.TSInterfaceDeclaration|undefined;

    function recordClassDeclaration(node: TSESTree.ClassDeclaration): void {
      if (!node.id) {
        return;
      }
      const hasTypeParameters = Boolean(node.typeParameters && node.typeParameters.params.length > 0);
      localClasses.set(node.id.name, {hasTypeParameters});
    }

    return {
      Program(program) {
        for (const stmt of program.body) {
          if (stmt.type === 'ClassDeclaration') {
            recordClassDeclaration(stmt);
          } else if ((stmt.type === 'ExportNamedDeclaration' || stmt.type === 'ExportDefaultDeclaration') &&
                     stmt.declaration?.type === 'ClassDeclaration') {
            recordClassDeclaration(stmt.declaration);
          } else if (stmt.type === 'TSModuleDeclaration' && stmt.declare && stmt.kind === 'global') {
            for (const member of stmt.body.body) {
              if (member.type !== 'TSInterfaceDeclaration' || member.id.name !== 'HTMLElementTagNameMap') {
                continue;
              }
              existingTagNameMapInterface ??= member;
              for (const prop of member.body.body) {
                if (prop.type !== 'TSPropertySignature') {
                  continue;
                }
                const key = getPropertyKeyName(prop);
                if (key !== undefined) {
                  tagNameMapEntries.set(key, prop);
                }
              }
            }
          }
        }
      },

      CallExpression(node) {
        if (!isCustomElementsDefineCall(node)) {
          return;
        }
        const firstArg = node.arguments[0];
        if (!firstArg) {
          return;
        }
        const tagName = getStaticStringValue(firstArg);
        if (tagName === undefined) {
          return;
        }
        defineCalls.push({
          callNode: node,
          tagName,
          classArg: node.arguments[1],
        });
      },

      'Program:exit'() {
        let sharedAnchorStatement: TSESTree.Node|undefined;
        const batchedMissingEntries: Array<{tagName: string, className: string}> = [];
        if (!existingTagNameMapInterface) {
          const seenBatchTags = new Set<string>();
          for (const {callNode, tagName, classArg} of defineCalls) {
            if (tagNameMapEntries.has(tagName)) {
              continue;
            }
            const className = classArg?.type === 'Identifier' ? classArg.name : undefined;
            const localClass = className ? localClasses.get(className) : undefined;
            if (className && localClass && !localClass.hasTypeParameters) {
              sharedAnchorStatement = getTopLevelStatement(callNode);
              if (!seenBatchTags.has(tagName)) {
                seenBatchTags.add(tagName);
                batchedMissingEntries.push({tagName, className});
              }
            }
          }
        }

        let usedBatchedFix = false;
        for (const {callNode, tagName, classArg} of defineCalls) {
          const entry = tagNameMapEntries.get(tagName);
          if (!entry) {
            const className = classArg?.type === 'Identifier' ? classArg.name : undefined;
            const localClass = className ? localClasses.get(className) : undefined;
            const fixableClassName = className && localClass && !localClass.hasTypeParameters ? className : undefined;
            const anchorStatement = sharedAnchorStatement ?? getTopLevelStatement(callNode);
            let entriesForFix: Array<{tagName: string, className: string}>|undefined;
            if (fixableClassName) {
              if (!existingTagNameMapInterface && !usedBatchedFix) {
                usedBatchedFix = true;
                entriesForFix = batchedMissingEntries;
              } else {
                entriesForFix = [{tagName, className: fixableClassName}];
              }
            }

            context.report({
              node: callNode,
              messageId: 'missingTagNameMapEntry',
              data: {tagName},
              fix: entriesForFix ? fixer => buildTagNameMapFix(fixer, sourceCode, existingTagNameMapInterface,
                                                               anchorStatement, entriesForFix) :
                                   undefined,
            });
            continue;
          }

          if (classArg?.type === 'Identifier') {
            const typeNode = entry.typeAnnotation?.typeAnnotation;
            const matchesClass = typeNode?.type === 'TSTypeReference' && typeNode.typeName.type === 'Identifier' &&
                typeNode.typeName.name === classArg.name;
            if (!matchesClass) {
              context.report({
                node: typeNode ?? entry,
                messageId: 'wrongTagNameMapType',
                data: {
                  tagName,
                  className: classArg.name,
                },
              });
            }
          }
        }
      },
    };
  },
});

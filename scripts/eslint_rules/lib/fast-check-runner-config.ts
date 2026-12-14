// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import type {TSESLint, TSESTree} from '@typescript-eslint/utils';

import {createRule} from './utils/ruleCreator.ts';

const GLOBAL_CONFIG_METHODS = new Set(['configureGlobal', 'installGlobalPlugin', 'resetConfigureGlobal']);
// The options in the replay snippet that fast-check prints on failure: `{seed, path, endOnFailure}`.
const REPLAY_OPTIONS = new Set(['seed', 'path', 'endOnFailure']);

/**
 * Strips TypeScript type-only wrappers (`as`, `satisfies`, `<T>...`) so
 * `{seed: 1} satisfies fc.Parameters<unknown>` cannot bypass inspection.
 */
function unwrapTypeExpression(node: TSESTree.Node): TSESTree.Node {
  let current = node;
  while (current.type === 'TSAsExpression' || current.type === 'TSSatisfiesExpression' ||
         current.type === 'TSTypeAssertion') {
    current = current.expression;
  }
  return current;
}

/**
 * Returns the object literal that holds the runner options: an inline literal
 * (`fc.assert(prop, {seed: 1})`) or the initializer of a `const` declared in
 * the same file (`const opts = {seed: 1}; fc.assert(prop, opts)`). Other
 * bindings, such as the `opts` parameter of a helper that forwards its
 * options, return `undefined`.
 */
function resolveOptionsObject(sourceCode: Readonly<TSESLint.SourceCode>,
                              node: TSESTree.Node): TSESTree.ObjectExpression|undefined {
  const unwrapped = unwrapTypeExpression(node);
  if (unwrapped.type === 'ObjectExpression') {
    return unwrapped;
  }
  if (unwrapped.type !== 'Identifier') {
    return undefined;
  }
  let scope: TSESLint.Scope.Scope|null = sourceCode.getScope(unwrapped);
  while (scope) {
    const variable = scope.set.get(unwrapped.name);
    if (variable) {
      for (const def of variable.defs) {
        if (def.type !== 'Variable' || def.parent.kind !== 'const' || !def.node.init) {
          continue;
        }
        const init = unwrapTypeExpression(def.node.init);
        if (init.type === 'ObjectExpression') {
          return init;
        }
      }
      return undefined;
    }
    scope = scope.upper;
  }
  return undefined;
}

export default createRule({
  name: 'fast-check-runner-config',
  meta: {
    type: 'problem',
    docs: {
      description: 'Enforce centralized fast-check runner configuration in property tests.',
      category: 'Possible Errors',
    },
    messages: {
      noReplayOption:
          'Do not check in the fast-check replay option `{{option}}`. test/unit/mocha-hooks.ts pins `seed: 42` globally, so re-running the test reproduces a failure; use replay options only locally during debugging.',
      noNumRunsOverride:
          'Do not override fast-check `numRuns`. test/unit/mocha-hooks.ts sets the default for all property tests; if a slow property needs fewer runs, disable this rule on that line and state the reason.',
      noGlobalConfig:
          'Do not call fast-check `{{method}}()` in test files. Global fast-check configuration is centralized in test/unit/mocha-hooks.ts.',
    },
    schema: [],
  },
  defaultOptions: [],
  create(context) {
    const namespaceNames = new Set<string>();
    const namedImports = new Map<string, string>();
    // A shared `const` options object is reported one time, not one time per call that uses it.
    const inspectedOptions = new Set<TSESTree.ObjectExpression>();

    return {
      // Record value imports from 'fast-check' so we do not collide with unrelated bindings like Chai's `assert`.
      // Tracked: `import * as fc from 'fast-check'`, `import fc from 'fast-check'`, `import {assert as fcAssert} from 'fast-check'`.
      // Ignored: imports from other modules and type-only imports (`import type {configureGlobal} from 'fast-check'`).
      ImportDeclaration(node) {
        if (node.source.value !== 'fast-check' || node.importKind === 'type') {
          return;
        }
        for (const specifier of node.specifiers) {
          if (specifier.type === 'ImportNamespaceSpecifier' || specifier.type === 'ImportDefaultSpecifier') {
            namespaceNames.add(specifier.local.name);
          } else if (specifier.type === 'ImportSpecifier' && specifier.importKind !== 'type') {
            const importedName =
                specifier.imported.type === 'Identifier' ? specifier.imported.name : specifier.imported.value;
            namedImports.set(specifier.local.name, importedName);
          }
        }
      },
      CallExpression(node) {
        let method: string|undefined;
        if (node.callee.type === 'Identifier') {
          method = namedImports.get(node.callee.name);
        } else if (node.callee.type === 'MemberExpression' && !node.callee.computed &&
                   node.callee.object.type === 'Identifier' && namespaceNames.has(node.callee.object.name) &&
                   node.callee.property.type === 'Identifier') {
          method = node.callee.property.name;
        }
        if (!method) {
          return;
        }
        if (GLOBAL_CONFIG_METHODS.has(method)) {
          context.report({node, messageId: 'noGlobalConfig', data: {method}});
          return;
        }
        if ((method !== 'assert' && method !== 'check') || !node.arguments[1]) {
          return;
        }
        // Inspect the runner options in `fc.assert(prop, options)` and `fc.check(prop, options)` for
        // replay options (`seed`, `path`, `endOnFailure`) and `numRuns` overrides.
        const options = resolveOptionsObject(context.sourceCode, node.arguments[1]);
        if (!options || inspectedOptions.has(options)) {
          return;
        }
        inspectedOptions.add(options);
        for (const prop of options.properties) {
          if (prop.type !== 'Property') {
            continue;
          }
          const key = !prop.computed && prop.key.type === 'Identifier' ?
              prop.key.name :
              (prop.key.type === 'Literal' && typeof prop.key.value === 'string' ? prop.key.value : null);
          if (key === null) {
            continue;
          }
          if (REPLAY_OPTIONS.has(key)) {
            context.report({node: prop, messageId: 'noReplayOption', data: {option: key}});
          } else if (key === 'numRuns') {
            context.report({node: prop, messageId: 'noNumRunsOverride'});
          }
        }
      },
    };
  },
});

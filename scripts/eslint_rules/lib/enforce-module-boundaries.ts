// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {AST_NODE_TYPES, type TSESTree} from '@typescript-eslint/utils';

import {createRule} from './utils/ruleCreator.ts';

function normalizePath(filename: string): string {
  return filename.replaceAll('\\', '/');
}

function isInSubtree(normalizedPath: string, subtree: string): boolean {
  return normalizedPath.startsWith(subtree) || normalizedPath.includes(`/${subtree}`);
}

function isTestFile(normalizedPath: string): boolean {
  return normalizedPath.endsWith('.test.ts') || normalizedPath.endsWith('.test.api.ts');
}

function isHostRuntimeObject(node: TSESTree.Expression): boolean {
  if (node.type === AST_NODE_TYPES.Identifier) {
    return node.name === 'HostRuntime';
  }
  return node.type === AST_NODE_TYPES.MemberExpression && !node.computed &&
      node.property.type === AST_NODE_TYPES.Identifier && node.property.name === 'HostRuntime';
}

export default createRule({
  name: 'enforce-module-boundaries',
  meta: {
    type: 'problem',
    docs: {
      description: 'Enforce module-boundary access invariants across `front_end/`.',
      category: 'Possible Errors',
    },
    messages: {
      noGlobalInspectorFrontendHost:
          'Do not access `InspectorFrontendHost` on `globalThis` or `window` outside `front_end/core/host/`. ' +
          'Use `Host.InspectorFrontendHost.InspectorFrontendHostInstance` instead.',
      noHostRuntimeEnvironmentCheck:
          'Keep `HostRuntime.IS_NODE` and `HostRuntime.IS_BROWSER` checks inside `front_end/core/platform/`. ' +
          'Expose a runtime-neutral method on `Platform.HostRuntime.HOST_RUNTIME` instead.',
      noEmulationCdpInPanel:
          'Do not access `SDK.EmulationModel` or call `.emulationAgent()` directly inside `front_end/panels/emulation/`. ' +
          'Route Emulation CDP commands through `front_end/models/emulation/` instead.',
    },
    schema: [],
  },
  defaultOptions: [],
  create(context) {
    const filename = normalizePath(context.filename);
    const inCoreHost = isInSubtree(filename, 'front_end/core/host/');
    const inCorePlatform = isInSubtree(filename, 'front_end/core/platform/');
    const inEmulationPanel = isInSubtree(filename, 'front_end/panels/emulation/') && !isTestFile(filename);

    return {
      MemberExpression(node) {
        if (node.computed || node.property.type !== AST_NODE_TYPES.Identifier) {
          return;
        }
        const propName = node.property.name;

        if (!inCoreHost && propName === 'InspectorFrontendHost' && node.object.type === AST_NODE_TYPES.Identifier &&
            (node.object.name === 'globalThis' || node.object.name === 'window')) {
          context.report({node, messageId: 'noGlobalInspectorFrontendHost'});
          return;
        }

        if (!inCorePlatform && (propName === 'IS_NODE' || propName === 'IS_BROWSER') &&
            isHostRuntimeObject(node.object)) {
          context.report({node, messageId: 'noHostRuntimeEnvironmentCheck'});
          return;
        }

        if (inEmulationPanel && propName === 'EmulationModel' && node.object.type === AST_NODE_TYPES.Identifier &&
            node.object.name === 'SDK') {
          context.report({node, messageId: 'noEmulationCdpInPanel'});
        }
      },

      CallExpression(node) {
        if (!inEmulationPanel) {
          return;
        }
        if (node.callee.type === AST_NODE_TYPES.MemberExpression && !node.callee.computed &&
            node.callee.property.type === AST_NODE_TYPES.Identifier && node.callee.property.name === 'emulationAgent') {
          context.report({node, messageId: 'noEmulationCdpInPanel'});
        }
      },

      ImportSpecifier(node) {
        if (inCorePlatform) {
          return;
        }
        const importedName =
            node.imported.type === AST_NODE_TYPES.Identifier ? node.imported.name : node.imported.value;
        if (importedName !== 'IS_NODE' && importedName !== 'IS_BROWSER') {
          return;
        }
        const importDecl = node.parent;
        if (importDecl?.type === AST_NODE_TYPES.ImportDeclaration &&
            /(?:HostRuntime|core\/platform)/.test(importDecl.source.value)) {
          context.report({node, messageId: 'noHostRuntimeEnvironmentCheck'});
        }
      },
    };
  },
});

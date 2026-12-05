// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {isLitHtmlTemplateCall} from './utils/lit.ts';
import {createRule} from './utils/ruleCreator.ts';

const EXPANDED_LISTENER = /@expanded=/g;

export default createRule({
  name: 'lit-no-expanded-event-listener',
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow `@expanded` listeners in Lit templates. Tree items dispatch `expand`, not `expanded`.',
      category: 'Possible Errors',
    },
    messages: {
      expandedListener: 'No element dispatches an `expanded` event, so this listener never runs. ' +
          '`<devtools-tree>` items dispatch `expand` (`UI.TreeOutline.TreeViewElement.ExpandEvent`). Use `@expand=`.',
    },
    fixable: 'code',
    schema: [],
  },
  defaultOptions: [],
  create: function(context) {
    const sourceCode = context.sourceCode;
    return {
      TaggedTemplateExpression(node) {
        if (!isLitHtmlTemplateCall(node)) {
          return;
        }
        for (const quasi of node.quasi.quasis) {
          const raw = sourceCode.getText(quasi);
          for (const match of raw.matchAll(EXPANDED_LISTENER)) {
            const start = quasi.range[0] + (match.index ?? 0);
            const end = start + match[0].length;
            context.report({
              node: quasi,
              loc: {
                start: sourceCode.getLocFromIndex(start),
                end: sourceCode.getLocFromIndex(end),
              },
              messageId: 'expandedListener',
              fix(fixer) {
                return fixer.replaceTextRange([start, end], '@expand=');
              },
            });
          }
        }
      },
    };
  },
});

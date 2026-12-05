// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import rule from '../lib/lit-no-expanded-event-listener.ts';

import {RuleTester} from './utils/RuleTester.ts';

new RuleTester().run('lit-no-expanded-event-listener', rule, {
  valid: [
    {
      name: 'allows @expand listeners',
      code: 'html`<li role="treeitem" @expand=${onExpand}></li>`',
      filename: 'front_end/panels/network/RequestPayloadView.ts',
    },
    {
      name: 'allows the expanded attribute and property bindings',
      code: 'Lit.html`<devtools-foo expanded .expanded=${x} ?expanded=${y}></devtools-foo>`',
      filename: 'front_end/components/test.ts',
    },
    {
      name: 'ignores templates that are not Lit html',
      code: 'css`<li @expanded=${onExpand}></li>`',
      filename: 'front_end/components/test.ts',
    },
    {
      name: 'ignores listeners whose name only starts with expanded',
      code: 'html`<li @expandedchange=${onChange}></li>`',
      filename: 'front_end/components/test.ts',
    },
  ],
  invalid: [
    {
      name: 'flags @expanded on a tree item and fixes it to @expand',
      code: 'html`<li role="treeitem" @expanded=${onExpand}></li>`',
      output: 'html`<li role="treeitem" @expand=${onExpand}></li>`',
      filename: 'front_end/panels/network/RequestPayloadView.ts',
      errors: [{messageId: 'expandedListener'}],
    },
    {
      name: 'flags @expanded in Lit.html with a multi-line template',
      code:
          'Lit.html`\n  <li\n      role="treeitem"\n      @expanded=${(e) => setting.set(e.detail.expanded)}\n  ></li>`',
      output:
          'Lit.html`\n  <li\n      role="treeitem"\n      @expand=${(e) => setting.set(e.detail.expanded)}\n  ></li>`',
      filename: 'front_end/components/test.ts',
      errors: [{messageId: 'expandedListener', line: 4}],
    },
    {
      name: 'flags every @expanded listener in the template',
      code: 'html`<li @expanded=${a}></li><li @expanded=${b}></li>`',
      output: 'html`<li @expand=${a}></li><li @expand=${b}></li>`',
      filename: 'front_end/components/test.ts',
      errors: [{messageId: 'expandedListener'}, {messageId: 'expandedListener'}],
    },
  ],
});

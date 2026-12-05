// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import rule from '../lib/lit-no-style-interpolation.ts';

import {RuleTester} from './utils/RuleTester.ts';

new RuleTester().run('lit-no-style-interpolation', rule, {
  valid: [
    {
      name: 'allows styleMap directive on style attribute',
      code: 'html`<div style=${Directives.styleMap({width: `${x}px`})}></div>`',
      filename: 'front_end/panels/foo/FooView.ts',
    },
    {
      name: 'allows destructured styleMap directive',
      code: 'html`<div style=${styleMap({color})}></div>`',
      filename: 'front_end/panels/foo/FooView.ts',
    },
    {
      name: 'allows static style attribute without interpolation',
      code: 'html`<div style="display: flex; gap: 4px"></div>`',
      filename: 'front_end/panels/foo/FooView.ts',
    },
    {
      name: 'allows interpolation inside non-style attributes',
      code: 'html`<div data-style="width: ${x}px" class="item ${cls}"></div>`',
      filename: 'front_end/panels/foo/FooView.ts',
    },
    {
      name: 'allows interpolation inside <style> element body',
      code: 'html`<style>.foo { color: ${color}; }</style>`',
      filename: 'front_end/panels/foo/FooView.ts',
    },
    {
      name: 'allows style="..." text outside of HTML tags',
      code: 'html`<code>style="width: ${x}px"</code>`',
      filename: 'front_end/panels/foo/FooView.ts',
    },
    {
      name: 'ignores non-Lit tagged templates',
      code: 'css`div[style="width: ${x}px"] {}`',
      filename: 'front_end/panels/foo/FooView.ts',
    },
    {
      name: 'ignores style="..." inside HTML comments',
      code: 'html`<!-- <div style="width: ${x}px"></div> --><div>ok</div>`',
      filename: 'front_end/panels/foo/FooView.ts',
    },
  ],
  invalid: [
    {
      name: 'flags double-quoted style attribute with interpolation',
      code: 'html`<div style="width: ${x}px"></div>`',
      filename: 'front_end/panels/foo/FooView.ts',
      errors: [{messageId: 'styleInterpolation'}],
    },
    {
      name: 'flags single-quoted style attribute with interpolation',
      code: 'Lit.html`<div style=\'background-color: ${color};\'></div>`',
      filename: 'front_end/panels/foo/FooView.ts',
      errors: [{messageId: 'styleInterpolation'}],
    },
    {
      name: 'flags multiple interpolations in one style attribute once',
      code: 'html`<div style="width: ${w}px; height: ${h}px"></div>`',
      filename: 'front_end/panels/foo/FooView.ts',
      errors: [{messageId: 'styleInterpolation'}],
    },
    {
      name: 'flags separate style attributes on separate elements',
      code: 'html`<div style="width: ${w}px"></div><span style="color: ${c}"></span>`',
      filename: 'front_end/panels/foo/FooView.ts',
      errors: [{messageId: 'styleInterpolation'}, {messageId: 'styleInterpolation'}],
    },
    {
      name: 'flags CSS custom property interpolation in style attribute',
      code: 'html`<span style="--color: ${color}"></span>`',
      filename: 'front_end/panels/foo/FooView.ts',
      errors: [{messageId: 'styleInterpolation'}],
    },
  ],
});

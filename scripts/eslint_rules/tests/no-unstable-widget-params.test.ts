// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import rule from '../lib/no-unstable-widget-params.ts';

import {RuleTester} from './utils/RuleTester.ts';

new RuleTester().run('no-unstable-widget-params', rule, {
  valid: [
    {
      name: 'allows stable callback references in widget params',
      code: 'html`${UI.Widget.widget(RowWidget, {node, onExpand: input.onExpand, onClick: this.#onClick})}`',
      filename: 'front_end/panels/elements/DOMTreeWidget.ts',
    },
    {
      name: 'allows inline factory function as the first argument to widget()',
      code: 'html`${widget(el => new FooWidget(el), {item: input.item})}`',
      filename: 'front_end/panels/elements/Foo.ts',
    },
    {
      name: 'allows inline arrow functions in Lit @event listeners',
      code: 'html`<button @click=${() => input.onClick(item)}></button>`',
      filename: 'front_end/panels/elements/Foo.ts',
    },
    {
      name: 'allows primitive and reference Lit .prop bindings',
      code: 'html`<devtools-foo .handler=${input.handler} .count=${42}></devtools-foo>`',
      filename: 'front_end/panels/elements/Foo.ts',
    },
    {
      name: 'allows literals in widget params when checkLiterals is false',
      code: 'html`${widget(RowWidget, {options: {a: 1}, items: [1, 2]})}`',
      filename: 'front_end/panels/elements/Foo.ts',
    },
    {
      name: 'ignores non-Widget receiver .widget() calls',
      code: 'CodeMirror.Decoration.widget(foo, {onClick: () => {}, size: new Size(1, 1)})',
      filename: 'front_end/panels/sources/Foo.ts',
    },
    {
      name: 'ignores WidgetUtils receiver .widgetConfig() calls',
      code: 'WidgetUtils.widgetConfig(RowWidget, {onClick: () => {}})',
      filename: 'front_end/ui/legacy/UIUtils.ts',
    },
    {
      name: 'ignores .prop= syntax inside text nodes, comments, and quoted attributes',
      code: 'html`<!-- <x .a=${() => {}}> -->' +
          '<div title="x .b=${() => {}}" .label="x ${() => {}}" .multi="${a}${() => {}}">text .c=${() => {}}</div>`',
      filename: 'front_end/panels/elements/Foo.ts',
    },
    {
      name: 'suppresses violations for files listed in burndown',
      code: 'html`${widget(RowWidget, {onClick: () => {}})}`',
      filename: 'front_end/panels/elements/Legacy.ts',
      options: [{burndown: ['front_end/panels/elements/Legacy.ts']}],
    },
    {
      name: 'allows new expressions when checkNewExpressions is false',
      code: 'html`${widget(Placeholder, {minimumSize: new Geometry.Size(1, 1)})}`',
      filename: 'front_end/panels/emulation/DeviceModeView.ts',
      options: [{checkNewExpressions: false}],
    },
    {
      name: 'allows Lit .prop callbacks when checkLitPropertyCallbacks is false',
      code: 'html`<devtools-foo .onSelect=${() => {}}></devtools-foo>`',
      filename: 'front_end/panels/elements/Foo.ts',
      options: [{checkLitPropertyCallbacks: false}],
    },
  ],
  invalid: [
    {
      name: 'flags inline arrow function in widget() params',
      code: 'html`${widget(ConsolePinPresenter, {pin, onRemove: () => input.onRemove(pin)})}`',
      filename: 'front_end/panels/console/ConsolePinPane.ts',
      errors: [{messageId: 'unstableWidgetCallback', data: {propName: 'onRemove'}}],
    },
    {
      name: 'flags .bind() in UI.Widget.widget() params',
      code: 'html`${UI.Widget.widget(RowWidget, {onClick: this.#handleClick.bind(this)})}`',
      filename: 'front_end/panels/elements/DOMTreeWidget.ts',
      errors: [{messageId: 'unstableWidgetCallback', data: {propName: 'onClick'}}],
    },
    {
      name: 'flags optional-chained .bind() in widget() params',
      code: 'html`${widget(RowWidget, {onClick: this.#handleClick?.bind(this)})}`',
      filename: 'front_end/panels/elements/DOMTreeWidget.ts',
      errors: [{messageId: 'unstableWidgetCallback', data: {propName: 'onClick'}}],
    },
    {
      name: 'flags inline function inside conditional and logical expressions in widget() params',
      code: 'html`${widget(RowWidget, {onEdit: canEdit ? () => edit(node) : undefined, ' +
          'onSave: canSave && (() => save(node))})}`',
      filename: 'front_end/panels/elements/DOMTreeWidget.ts',
      errors: [
        {messageId: 'unstableWidgetCallback', data: {propName: 'onEdit'}},
        {messageId: 'unstableWidgetCallback', data: {propName: 'onSave'}},
      ],
    },
    {
      name: 'flags method shorthand in widgetConfig() params',
      code: 'html`<devtools-widget .widgetConfig=${widgetConfig(RowWidget, {onSave() {}})}></devtools-widget>`',
      filename: 'front_end/panels/elements/DOMTreeWidget.ts',
      errors: [{messageId: 'unstableWidgetCallback', data: {propName: 'onSave'}}],
    },
    {
      name: 'flags new expression in widget() params',
      code: 'html`${widget(Placeholder, {minimumSize: new Geometry.Size(1, 1)})}`',
      filename: 'front_end/panels/emulation/DeviceModeView.ts',
      errors: [{messageId: 'unstableWidgetNewInstance', data: {propName: 'minimumSize'}}],
    },
    {
      name: 'flags object and array literals when checkLiterals is enabled',
      code: 'html`${widget(RowWidget, {options: {a: 1}, items: [1, 2]})}`',
      filename: 'front_end/panels/elements/Foo.ts',
      options: [{checkLiterals: true}],
      errors: [
        {messageId: 'unstableWidgetLiteral', data: {propName: 'options'}},
        {messageId: 'unstableWidgetLiteral', data: {propName: 'items'}},
      ],
    },
    {
      name: 'flags inline arrow function in Lit .prop binding',
      code: 'html`<devtools-foo .onSelect=${(x: number) => handle(x)}></devtools-foo>`',
      filename: 'front_end/panels/elements/Foo.ts',
      errors: [{messageId: 'unstableLitPropertyCallback', data: {propName: '.onSelect'}}],
    },
    {
      name: 'flags single-quoted and double-quoted Lit .prop callback bindings',
      code: 'html`<devtools-foo .onSelect=\'${() => {}}\' .onClose="${() => {}}"></devtools-foo>`',
      filename: 'front_end/panels/elements/Foo.ts',
      errors: [
        {messageId: 'unstableLitPropertyCallback', data: {propName: '.onSelect'}},
        {messageId: 'unstableLitPropertyCallback', data: {propName: '.onClose'}},
      ],
    },
    {
      name: 'flags unstable widget params wrapped in TS as or satisfies assertions',
      code: 'html`${widget(RowWidget, {onClick: () => {}} as Partial<RowWidget>)}` + ' +
          '`${widget(RowWidget, {size: new Size(1, 1)} satisfies Partial<RowWidget>)}`',
      filename: 'front_end/panels/elements/Foo.ts',
      errors: [
        {messageId: 'unstableWidgetCallback', data: {propName: 'onClick'}},
        {messageId: 'unstableWidgetNewInstance', data: {propName: 'size'}},
      ],
    },
    {
      name: 'flags unstable widget params inside conditional and logical expressions',
      code: 'html`${widget(RowWidget, cond ? {onClick: () => {}} : undefined)}` + ' +
          '`${widget(RowWidget, fallback || {size: new Size(1, 1)})}`',
      filename: 'front_end/panels/elements/Foo.ts',
      errors: [
        {messageId: 'unstableWidgetCallback', data: {propName: 'onClick'}},
        {messageId: 'unstableWidgetNewInstance', data: {propName: 'size'}},
      ],
    },
    {
      name: 'reports <computed> for computed identifier keys in widget params',
      code: 'html`${widget(RowWidget, {[key]: () => {}, [\'onClose\']: () => {}})}`',
      filename: 'front_end/panels/elements/Foo.ts',
      errors: [
        {messageId: 'unstableWidgetCallback', data: {propName: '<computed>'}},
        {messageId: 'unstableWidgetCallback', data: {propName: 'onClose'}},
      ],
    },
    {
      name: 'flags .bind() in Lit .prop binding with whitespace and preceding directives',
      code:
          'html`<devtools-foo class="a" ${ref(cb)} .dialogShownCallback = ${this.#onShown.bind(this)}></devtools-foo>`',
      filename: 'front_end/ui/components/menus/Menu.ts',
      errors: [{messageId: 'unstableLitPropertyCallback', data: {propName: '.dialogShownCallback'}}],
    },
    {
      name: 'reports staleBurndownEntry when a burndown file has no violations',
      code: 'html`${widget(RowWidget, {onClick: this.#onClick})}`',
      filename: 'front_end/panels/elements/Cleaned.ts',
      options: [{burndown: ['front_end/panels/elements/Cleaned.ts']}],
      errors: [{messageId: 'staleBurndownEntry', data: {file: 'front_end/panels/elements/Cleaned.ts'}}],
    },
  ],
});

// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import rule from '../lib/enforce-custom-element-tag-name-map.ts';

import {RuleTester} from './utils/RuleTester.ts';

new RuleTester().run('enforce-custom-element-tag-name-map', rule, {
  valid: [
    {
      name: 'allows entry declared before customElements.define',
      code: `
        export class Foo extends HTMLElement {}
        declare global {
          interface HTMLElementTagNameMap {
            'devtools-foo': Foo;
          }
        }
        customElements.define('devtools-foo', Foo);
      `,
    },
    {
      name: 'allows entry declared after customElements.define',
      code: `
        class Foo extends HTMLElement {}
        customElements.define('devtools-foo', Foo);
        declare global {
          interface HTMLElementTagNameMap {
            'devtools-foo': Foo;
          }
        }
      `,
    },
    {
      name: 'allows two elements in one HTMLElementTagNameMap',
      code: `
        export class Foo extends HTMLElement {}
        export class Bar extends HTMLElement {}
        customElements.define('devtools-foo', Foo);
        customElements.define('devtools-bar', Bar);
        declare global {
          interface HTMLElementTagNameMap {
            'devtools-foo': Foo;
            'devtools-bar': Bar;
          }
        }
      `,
    },
    {
      name: 'allows generic class with type arguments in the map entry',
      code: `
        export class WidgetElement<T> extends HTMLElement {}
        customElements.define('devtools-widget', WidgetElement);
        declare global {
          interface HTMLElementTagNameMap {
            'devtools-widget': WidgetElement<unknown>;
          }
        }
      `,
    },
    {
      name: 'allows template literal without expressions',
      code: `
        export class Foo extends HTMLElement {}
        customElements.define(\`devtools-foo\`, Foo);
        declare global {
          interface HTMLElementTagNameMap {
            'devtools-foo': Foo;
          }
        }
      `,
    },
    {
      name: 'allows window and globalThis customElements.define with matching entries',
      code: `
        export class Foo extends HTMLElement {}
        export class Bar extends HTMLElement {}
        window.customElements.define('devtools-foo', Foo);
        globalThis.customElements?.define('devtools-bar', Bar);
        declare global {
          interface HTMLElementTagNameMap {
            'devtools-foo': Foo;
            'devtools-bar': Bar;
          }
        }
      `,
    },
    {
      name: 'allows a file with an HTMLElementTagNameMap and no registration',
      code: `
        export class Foo extends HTMLElement {}
        declare global {
          interface HTMLElementTagNameMap {
            'devtools-foo': Foo;
          }
        }
      `,
    },
    {
      name: 'ignores non-static tag names (left to enforce-custom-element-prefix)',
      code: `
        const tag = 'devtools-foo';
        customElements.define(tag, class extends HTMLElement {});
        customElements.define(\`devtools-\${tag}\`, class extends HTMLElement {});
      `,
    },
    {
      name: 'allows anonymous class when map entry is present',
      code: `
        declare global {
          interface HTMLElementTagNameMap {
            'devtools-foo': HTMLElement;
          }
        }
        customElements.define('devtools-foo', class extends HTMLElement {});
      `,
    },
    {
      name: 'ignores unrelated define calls',
      code: `
        const registry = {define(_name: string, _ctor: unknown) {}};
        registry.define('devtools-foo', class {});
      `,
    },
  ],
  invalid: [
    {
      name: 'appends declare global block when no map exists for local non-generic class',
      code: `export class Foo extends HTMLElement {}\ncustomElements.define('devtools-foo', Foo);`,
      output: [
        `export class Foo extends HTMLElement {}`,
        `customElements.define('devtools-foo', Foo);`,
        ``,
        `declare global {`,
        `  interface HTMLElementTagNameMap {`,
        `    'devtools-foo': Foo;`,
        `  }`,
        `}`,
      ].join('\n'),
      errors: [{
        messageId: 'missingTagNameMapEntry',
        data: {tagName: 'devtools-foo'},
      }],
    },
    {
      name: 'extends existing HTMLElementTagNameMap block when tag is missing',
      code: [
        `export class Foo extends HTMLElement {}`,
        `export class Bar extends HTMLElement {}`,
        `customElements.define('devtools-foo', Foo);`,
        `customElements.define('devtools-bar', Bar);`,
        `declare global {`,
        `  interface HTMLElementTagNameMap {`,
        `    'devtools-foo': Foo;`,
        `  }`,
        `}`,
      ].join('\n'),
      output: [
        `export class Foo extends HTMLElement {}`,
        `export class Bar extends HTMLElement {}`,
        `customElements.define('devtools-foo', Foo);`,
        `customElements.define('devtools-bar', Bar);`,
        `declare global {`,
        `  interface HTMLElementTagNameMap {`,
        `    'devtools-foo': Foo;`,
        `    'devtools-bar': Bar;`,
        `  }`,
        `}`,
      ].join('\n'),
      errors: [{
        messageId: 'missingTagNameMapEntry',
        data: {tagName: 'devtools-bar'},
      }],
    },
    {
      name: 'extends existing HTMLElementTagNameMap when last member ends with a comma',
      code: [
        `export class Foo extends HTMLElement {}`,
        `export class Bar extends HTMLElement {}`,
        `customElements.define('devtools-foo', Foo);`,
        `customElements.define('devtools-bar', Bar);`,
        `declare global {`,
        `  interface HTMLElementTagNameMap {`,
        `    'devtools-foo': Foo,`,
        `  }`,
        `}`,
      ].join('\n'),
      output: [
        `export class Foo extends HTMLElement {}`,
        `export class Bar extends HTMLElement {}`,
        `customElements.define('devtools-foo', Foo);`,
        `customElements.define('devtools-bar', Bar);`,
        `declare global {`,
        `  interface HTMLElementTagNameMap {`,
        `    'devtools-foo': Foo,`,
        `    'devtools-bar': Bar;`,
        `  }`,
        `}`,
      ].join('\n'),
      errors: [{
        messageId: 'missingTagNameMapEntry',
        data: {tagName: 'devtools-bar'},
      }],
    },
    {
      name: 'extends existing HTMLElementTagNameMap when last member shares line with closing brace',
      code: [
        `export class Foo extends HTMLElement {}`,
        `export class Bar extends HTMLElement {}`,
        `customElements.define('devtools-foo', Foo);`,
        `customElements.define('devtools-bar', Bar);`,
        `declare global {`,
        `  interface HTMLElementTagNameMap {`,
        `    'devtools-foo': Foo; }`,
        `}`,
      ].join('\n'),
      output: [
        `export class Foo extends HTMLElement {}`,
        `export class Bar extends HTMLElement {}`,
        `customElements.define('devtools-foo', Foo);`,
        `customElements.define('devtools-bar', Bar);`,
        `declare global {`,
        `  interface HTMLElementTagNameMap {`,
        `    'devtools-foo': Foo;`,
        `    'devtools-bar': Bar; }`,
        `}`,
      ].join('\n'),
      errors: [{
        messageId: 'missingTagNameMapEntry',
        data: {tagName: 'devtools-bar'},
      }],
    },
    {
      name: 'merges two top-level define calls into a single declare global block',
      code: [
        `export class Foo extends HTMLElement {}`,
        `export class Bar extends HTMLElement {}`,
        `customElements.define('devtools-foo', Foo);`,
        `customElements.define('devtools-bar', Bar);`,
      ].join('\n'),
      output: [
        `export class Foo extends HTMLElement {}`,
        `export class Bar extends HTMLElement {}`,
        `customElements.define('devtools-foo', Foo);`,
        `customElements.define('devtools-bar', Bar);`,
        ``,
        `declare global {`,
        `  interface HTMLElementTagNameMap {`,
        `    'devtools-foo': Foo;`,
        `    'devtools-bar': Bar;`,
        `  }`,
        `}`,
      ].join('\n'),
      errors: [
        {messageId: 'missingTagNameMapEntry', data: {tagName: 'devtools-foo'}},
        {messageId: 'missingTagNameMapEntry', data: {tagName: 'devtools-bar'}},
      ],
    },
    {
      name: 'preserves trailing line comment when last member omits semicolon',
      code: [
        `export class Foo extends HTMLElement {}`,
        `export class Bar extends HTMLElement {}`,
        `customElements.define('devtools-foo', Foo);`,
        `customElements.define('devtools-bar', Bar);`,
        `declare global {`,
        `  interface HTMLElementTagNameMap {`,
        `    'devtools-foo': Foo // keep on foo`,
        `  }`,
        `}`,
      ].join('\n'),
      output: [
        `export class Foo extends HTMLElement {}`,
        `export class Bar extends HTMLElement {}`,
        `customElements.define('devtools-foo', Foo);`,
        `customElements.define('devtools-bar', Bar);`,
        `declare global {`,
        `  interface HTMLElementTagNameMap {`,
        `    'devtools-foo': Foo; // keep on foo`,
        `    'devtools-bar': Bar;`,
        `  }`,
        `}`,
      ].join('\n'),
      errors: [{
        messageId: 'missingTagNameMapEntry',
        data: {tagName: 'devtools-bar'},
      }],
    },
    {
      name: 'inserts after multi-line block comment starting on the last member line',
      code: [
        `export class Foo extends HTMLElement {}`,
        `export class Bar extends HTMLElement {}`,
        `customElements.define('devtools-foo', Foo);`,
        `customElements.define('devtools-bar', Bar);`,
        `declare global {`,
        `  interface HTMLElementTagNameMap {`,
        `    'devtools-foo': Foo; /* multi`,
        `      line comment */`,
        `  }`,
        `}`,
      ].join('\n'),
      output: [
        `export class Foo extends HTMLElement {}`,
        `export class Bar extends HTMLElement {}`,
        `customElements.define('devtools-foo', Foo);`,
        `customElements.define('devtools-bar', Bar);`,
        `declare global {`,
        `  interface HTMLElementTagNameMap {`,
        `    'devtools-foo': Foo; /* multi`,
        `      line comment */`,
        `    'devtools-bar': Bar;`,
        `  }`,
        `}`,
      ].join('\n'),
      errors: [{
        messageId: 'missingTagNameMapEntry',
        data: {tagName: 'devtools-bar'},
      }],
    },
    {
      name: 'preserves comments inside an empty HTMLElementTagNameMap block',
      code: [
        `export class Foo extends HTMLElement {}`,
        `customElements.define('devtools-foo', Foo);`,
        `declare global {`,
        `  interface HTMLElementTagNameMap {`,
        `    // keep comment`,
        `  }`,
        `}`,
      ].join('\n'),
      output: [
        `export class Foo extends HTMLElement {}`,
        `customElements.define('devtools-foo', Foo);`,
        `declare global {`,
        `  interface HTMLElementTagNameMap {`,
        `    // keep comment`,
        `    'devtools-foo': Foo;`,
        `  }`,
        `}`,
      ].join('\n'),
      errors: [{
        messageId: 'missingTagNameMapEntry',
        data: {tagName: 'devtools-foo'},
      }],
    },
    {
      name: 'extends an empty existing HTMLElementTagNameMap block',
      code: [
        `export class Foo extends HTMLElement {}`,
        `customElements.define('devtools-foo', Foo);`,
        `declare global {`,
        `  interface HTMLElementTagNameMap {}`,
        `}`,
      ].join('\n'),
      output: [
        `export class Foo extends HTMLElement {}`,
        `customElements.define('devtools-foo', Foo);`,
        `declare global {`,
        `  interface HTMLElementTagNameMap {`,
        `    'devtools-foo': Foo;`,
        `  }`,
        `}`,
      ].join('\n'),
      errors: [{
        messageId: 'missingTagNameMapEntry',
        data: {tagName: 'devtools-foo'},
      }],
    },
    {
      name: 'appends declare global at top level when define is inside an if statement',
      code: [
        `export class Foo extends HTMLElement {}`,
        `if (!customElements.get('devtools-foo')) {`,
        `  customElements.define('devtools-foo', Foo);`,
        `}`,
      ].join('\n'),
      output: [
        `export class Foo extends HTMLElement {}`,
        `if (!customElements.get('devtools-foo')) {`,
        `  customElements.define('devtools-foo', Foo);`,
        `}`,
        ``,
        `declare global {`,
        `  interface HTMLElementTagNameMap {`,
        `    'devtools-foo': Foo;`,
        `  }`,
        `}`,
      ].join('\n'),
      errors: [{
        messageId: 'missingTagNameMapEntry',
        data: {tagName: 'devtools-foo'},
      }],
    },
    {
      name: 'ignores non-global HTMLElementTagNameMap interface',
      code: [
        `export class Foo extends HTMLElement {}`,
        `interface HTMLElementTagNameMap {`,
        `  'devtools-foo': Foo;`,
        `}`,
        `customElements.define('devtools-foo', Foo);`,
      ].join('\n'),
      output: [
        `export class Foo extends HTMLElement {}`,
        `interface HTMLElementTagNameMap {`,
        `  'devtools-foo': Foo;`,
        `}`,
        `customElements.define('devtools-foo', Foo);`,
        ``,
        `declare global {`,
        `  interface HTMLElementTagNameMap {`,
        `    'devtools-foo': Foo;`,
        `  }`,
        `}`,
      ].join('\n'),
      errors: [{
        messageId: 'missingTagNameMapEntry',
        data: {tagName: 'devtools-foo'},
      }],
    },
    {
      name: 'reports without fix for generic class',
      code: [
        `export class WidgetElement<T> extends HTMLElement {}`,
        `customElements.define('devtools-widget', WidgetElement);`,
      ].join('\n'),
      output: null,
      errors: [{
        messageId: 'missingTagNameMapEntry',
        data: {tagName: 'devtools-widget'},
      }],
    },
    {
      name: 'reports without fix for anonymous class',
      code: `customElements.define('devtools-foo', class extends HTMLElement {});`,
      output: null,
      errors: [{
        messageId: 'missingTagNameMapEntry',
        data: {tagName: 'devtools-foo'},
      }],
    },
    {
      name: 'reports without fix for imported class',
      code: [
        `import {Foo} from './Foo.js';`,
        `customElements.define('devtools-foo', Foo);`,
      ].join('\n'),
      output: null,
      errors: [{
        messageId: 'missingTagNameMapEntry',
        data: {tagName: 'devtools-foo'},
      }],
    },
    {
      name: 'reports window.customElements.define and optional globalThis?.customElements?.define',
      code: [
        `window.customElements.define('devtools-a', class extends HTMLElement {});`,
        `globalThis?.customElements?.define('devtools-b', class extends HTMLElement {});`,
      ].join('\n'),
      output: null,
      errors: [
        {messageId: 'missingTagNameMapEntry', data: {tagName: 'devtools-a'}},
        {messageId: 'missingTagNameMapEntry', data: {tagName: 'devtools-b'}},
      ],
    },
    {
      name: 'reports wrong type in HTMLElementTagNameMap entry',
      code: [
        `export class Foo extends HTMLElement {}`,
        `export class Bar extends HTMLElement {}`,
        `customElements.define('devtools-foo', Foo);`,
        `declare global {`,
        `  interface HTMLElementTagNameMap {`,
        `    'devtools-foo': Bar;`,
        `  }`,
        `}`,
      ].join('\n'),
      output: null,
      errors: [{
        messageId: 'wrongTagNameMapType',
        data: {tagName: 'devtools-foo', className: 'Foo'},
      }],
    },
  ],
});

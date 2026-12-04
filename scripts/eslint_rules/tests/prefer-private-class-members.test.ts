// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import rule from '../lib/prefer-private-class-members.ts';

import {RuleTester} from './utils/RuleTester.ts';

new RuleTester().run('prefer-private-class-members', rule, {
  valid: [
    {
      name: 'allows private hash method',
      code: `class Foo {
        #method() {}
      }
      `,
      filename: 'test/e2e/folder/file.ts',
    },
    {
      name: 'allows public method',
      code: `class Foo {
        public method() {}
      }
      `,
      filename: 'test/e2e/folder/file.ts',
    },
    {
      name: 'allows public field',
      code: `class Foo {
        public field: string;
      }
      `,
      filename: 'test/e2e/folder/file.ts',
    },
    {
      name: 'allows private constructor',
      code: `class Foo {
        private constructor() {}
      }
      `,
      filename: 'test/e2e/folder/file.ts',
    },
    {
      name: 'allows protected method and field',
      code: `class Foo {
        protected field = 1;
        protected method() {}
      }
      `,
      filename: 'front_end/core/common/Foo.ts',
    },
    {
      name: 'allows public, protected, and readonly constructor parameter properties',
      code: `class Foo {
        constructor(public a: string, protected b: string, readonly c: string) {}
      }
      `,
      filename: 'front_end/models/issues_manager/Foo.ts',
    },
    {
      name: 'allows private *ForTest constructor parameter properties',
      code: `class Foo {
        constructor(private readonly barForTest: string) {}
      }
      `,
      filename: 'front_end/models/issues_manager/Foo.ts',
    },
    {
      name: 'suppresses private constructor parameter properties for burndown-listed file',
      code: `class Foo {
        constructor(private readonly bar: string) {}
      }
      `,
      filename: 'front_end/core/sdk/Foo.ts',
      options: [{burndown: ['front_end/core/sdk/Foo.ts']}],
    },
    {
      name: 'allows private *ForTest methods used by layout test sniffers',
      code: `class Foo {
        private originalContentRequestedForTest(): void {}
      }
      `,
      filename: 'front_end/panels/sources/Foo.ts',
    },
    {
      name: 'allows private *ForTests methods used by layout test sniffers',
      code: `class Foo {
        private messageAppendedForTests(): void {}
      }
      `,
      filename: 'front_end/panels/console/Foo.ts',
    },
    {
      name: 'allows private *ForTest fields',
      code: `class Foo {
        private updatedForTest = false;
      }
      `,
      filename: 'front_end/panels/sources/Foo.ts',
    },
    {
      name: 'suppresses errors for burndown-listed file with private members',
      code: `class Foo {
        private field = 1;
        private method() {}
      }
      `,
      filename: 'front_end/core/common/Foo.ts',
      options: [{burndown: ['front_end/core/common/Foo.ts']}],
    },
  ],

  invalid: [
    {
      name: 'disallows private method modifier and autofixes in-class references',
      code: `class Foo {
        private method() {}
        run() {
          this.method();
        }
      }
      `,
      output: `class Foo {
        #method() {}
        run() {
          this.#method();
        }
      }
      `,
      filename: 'test/e2e/folder/file.ts',
      errors: [{messageId: 'doNotUsePrivate'}],
    },
    {
      name: 'disallows private field modifier and autofixes in-class references',
      code: `class Foo {
        private readonly field: string;
        constructor() {
          this.field = 'hello';
        }
      }
      `,
      output: `class Foo {
        readonly #field: string;
        constructor() {
          this.#field = 'hello';
        }
      }
      `,
      filename: 'test/e2e/folder/file.ts',
      errors: [{messageId: 'doNotUsePrivate'}],
    },
    {
      name: 'reports without autofix when dynamic bracket access exists',
      code: `class Foo {
        private dispatch() {}
        constructor() {
          this['dispatch']();
        }
      }
      `,
      filename: 'front_end/core/host/InspectorFrontendHost.ts',
      errors: [{messageId: 'doNotUsePrivate'}],
    },
    {
      name: 'reports without autofix when member is destructured from this',
      code: `class Foo {
        private prop = 1;
        run() {
          const {prop} = this;
          return prop;
        }
      }
      `,
      filename: 'front_end/core/common/Foo.ts',
      errors: [{messageId: 'doNotUsePrivate'}],
    },
    {
      name: 'reports without autofix when member is deleted via delete operator',
      code: `class Foo {
        private prop?: number;
        run() {
          delete this.prop;
        }
      }
      `,
      filename: 'front_end/core/common/Foo.ts',
      errors: [{messageId: 'doNotUsePrivate'}],
    },
    {
      name: 'reports without autofix when static member is accessed via instance this',
      code: `class Foo {
        private static prop = 1;
        run() {
          return (this as unknown as typeof Foo).prop ?? this.prop;
        }
      }
      `,
      filename: 'front_end/core/common/Foo.ts',
      errors: [{messageId: 'doNotUsePrivate'}],
    },
    {
      name: 'reports without autofix when member is accessed via non-lexical this in nested function',
      code: `class Foo {
        private prop = 1;
        run() {
          const obj = {
            prop: 2,
            get() {
              return this.prop;
            },
          };
          return obj.get();
        }
      }
      `,
      filename: 'front_end/core/common/Foo.ts',
      errors: [{messageId: 'doNotUsePrivate'}],
    },
    {
      name: 'reports without autofix when member is referenced in a TSQualifiedName type position',
      code: `class Foo {
        private static prop = {bar: 'baz'};
        run(x: typeof Foo.prop.bar) {
          return x;
        }
      }
      `,
      filename: 'front_end/core/common/Foo.ts',
      errors: [{messageId: 'doNotUsePrivate'}],
    },
    {
      name: 'reports without autofix when private method is reassigned via bind(this)',
      code: `class Foo {
        private onMove() {}
        constructor() {
          this.onMove = this.onMove.bind(this);
        }
      }
      `,
      filename: 'front_end/core/common/Foo.ts',
      errors: [{messageId: 'doNotUsePrivate'}],
    },
    {
      name: 'disallows private constructor parameter property',
      code: `class Foo {
        constructor(private readonly bar: string) {}
      }
      `,
      filename: 'front_end/models/issues_manager/Foo.ts',
      errors: [{messageId: 'doNotUsePrivate'}],
    },
    {
      name: 'disallows private constructor parameter property with default value',
      code: `class Foo {
        constructor(private bar = 'x') {}
      }
      `,
      filename: 'front_end/models/issues_manager/Foo.ts',
      errors: [{messageId: 'doNotUsePrivate'}],
    },
    {
      name: 'reports staleBurndownEntry when burndown-listed file has no private members',
      code: `class Clean {
        #field = 1;
        #method() {}
      }
      `,
      filename: 'front_end/core/common/Clean.ts',
      options: [{burndown: ['front_end/core/common/Clean.ts']}],
      errors: [
        {
          messageId: 'staleBurndownEntry',
          data: {file: 'front_end/core/common/Clean.ts'},
        },
      ],
    },
    {
      name: 'reports staleBurndownEntry when burndown-listed file only has exempted *ForTest members',
      code: `class Clean {
        private updatedForTest(): void {}
      }
      `,
      filename: 'front_end/core/common/Clean.ts',
      options: [{burndown: ['front_end/core/common/Clean.ts']}],
      errors: [
        {
          messageId: 'staleBurndownEntry',
          data: {file: 'front_end/core/common/Clean.ts'},
        },
      ],
    },
  ],
});

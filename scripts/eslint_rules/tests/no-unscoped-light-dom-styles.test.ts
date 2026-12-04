// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import tsParser from '@typescript-eslint/parser';
import {assert} from 'chai';
import {ESLint, type Linter} from 'eslint';
import {describe, it} from 'mocha';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import ts from 'typescript';

import rule from '../lib/no-unscoped-light-dom-styles.ts';

import {RuleTester, typeCheckingOptions} from './utils/RuleTester.ts';

new RuleTester().run('no-unscoped-light-dom-styles', rule, {
  valid: [
    {
      name: 'allows unscoped sheet in Shadow DOM widget (super useShadowDom)',
      code: `
        import unscopedStyles from './resources/no-unscoped-light-dom-styles-unscoped.css.js';
        class ShadowWidget {
          constructor() {
            super({useShadowDom: true});
          }
          render() {
            return html\`<style>\${unscopedStyles}</style>\`;
          }
        }
      `,
      filename: 'scripts/eslint_rules/tests/file.ts',
    },
    {
      name: 'allows fully scoped sheet in Light DOM widget',
      code: `
        import scopedStyles from './resources/no-unscoped-light-dom-styles-scoped.css.js';
        class LightWidget {
          constructor() {
            super();
          }
          render() {
            return html\`<style>\${scopedStyles}</style>\`;
          }
        }
      `,
      filename: 'scripts/eslint_rules/tests/file.ts',
    },
    {
      name: 'allows allowed at-rules like keyframes outside @scope',
      code: `
        import keyframesStyles from './resources/no-unscoped-light-dom-styles-keyframes-scoped.css.js';
        class LightWidget {
          constructor() {
            super();
          }
          render() {
            return html\`<style>\${keyframesStyles}</style>\`;
          }
        }
      `,
      filename: 'scripts/eslint_rules/tests/file.ts',
    },
    {
      name: 'allows @media containing only @scope',
      code: `
        import mediaScopedStyles from './resources/no-unscoped-light-dom-styles-media-scoped.css.js';
        class LightWidget {
          constructor() {
            super();
          }
          render() {
            return html\`<style>\${mediaScopedStyles}</style>\`;
          }
        }
      `,
      filename: 'scripts/eslint_rules/tests/file.ts',
    },
    {
      name: 'allows shared namespace sheet when wrapped in inline @scope',
      code: `
        import * as UI from './ui.js';
        class LightWidget {
          constructor() {
            super();
          }
          render() {
            return html\`<style>@scope to (devtools-widget > *) { \${UI.inspectorCommonStyles} }</style>\`;
          }
        }
      `,
      filename: 'scripts/eslint_rules/tests/file.ts',
    },
    {
      name: 'allows .template= inert template in devtools-tree',
      code: `
        import unscopedStyles from './resources/no-unscoped-light-dom-styles-unscoped.css.js';
        class LightWidget {
          constructor() {
            super();
          }
          render() {
            return html\`<devtools-tree .template=\${html\`<style>\${unscopedStyles}</style>\`}></devtools-tree>\`;
          }
        }
      `,
      filename: 'scripts/eslint_rules/tests/file.ts',
    },
    {
      name: 'allows render() into shadow root target',
      code: `
        import unscopedStyles from './resources/no-unscoped-light-dom-styles-unscoped.css.js';
        class LightWidget {
          #shadow: ShadowRoot;
          constructor() {
            super();
          }
          render() {
            render(html\`<style>\${unscopedStyles}</style>\`, this.#shadow);
          }
        }
      `,
      filename: 'scripts/eslint_rules/tests/file.ts',
    },
    {
      name: 'allows this.glassPane.registerRequiredCSS(styles)',
      code: `
        import unscopedStyles from './resources/no-unscoped-light-dom-styles-unscoped.css.js';
        class LightWidget {
          glassPane: any;
          constructor() {
            super();
            this.glassPane.registerRequiredCSS(unscopedStyles);
          }
        }
      `,
      filename: 'scripts/eslint_rules/tests/file.ts',
    },
    {
      name: 'allows DEFAULT_VIEW used by Shadow DOM widget',
      code: `
        import unscopedStyles from './resources/no-unscoped-light-dom-styles-unscoped.css.js';
        export const DEFAULT_VIEW = () => {
          return html\`<style>\${unscopedStyles}</style>\`;
        };
        class ShadowWidget {
          constructor() {
            super({useShadowDom: true});
          }
          view = DEFAULT_VIEW;
        }
      `,
      filename: 'scripts/eslint_rules/tests/file.ts',
    },
    {
      name: 'allows UI.Panel.Panel subclass with super(name, true)',
      code: `
        import unscopedStyles from './resources/no-unscoped-light-dom-styles-unscoped.css.js';
        class MyPanel extends UI.Panel.Panel {
          constructor() {
            super('my-panel', true);
          }
          render() {
            return html\`<style>\${unscopedStyles}</style>\`;
          }
        }
      `,
      filename: 'scripts/eslint_rules/tests/file.ts',
    },
    {
      name: 'allows dynamic expression in style tag',
      code: `
        class LightWidget {
          constructor() {
            super();
          }
          render(input: any) {
            return html\`<style>\${input.fontFaceRule}</style>\`;
          }
        }
      `,
      filename: 'scripts/eslint_rules/tests/file.ts',
    },
    {
      name: 'suppresses errors for burndown-listed file with findings',
      code: `
        import unscopedStyles from './resources/no-unscoped-light-dom-styles-unscoped.css.js';
        class LightWidget {
          constructor() {
            super();
          }
          render() {
            return html\`<style>\${unscopedStyles}</style>\`;
          }
        }
      `,
      filename: 'scripts/eslint_rules/tests/file.ts',
      options: [{burndown: ['scripts/eslint_rules/tests/file.ts']}],
    },
    {
      name: 'allows super({useShadowDom: "pure"})',
      code: `
        import unscopedStyles from './resources/no-unscoped-light-dom-styles-unscoped.css.js';
        class PureShadowWidget {
          constructor() {
            super({useShadowDom: 'pure'});
          }
          render() {
            return html\`<style>\${unscopedStyles}</style>\`;
          }
        }
      `,
      filename: 'scripts/eslint_rules/tests/file.ts',
    },
    {
      name: 'allows custom element calling this.attachShadow() and rendering unscoped styles into shadow root',
      code: `
        import unscopedStyles from './resources/no-unscoped-light-dom-styles-unscoped.css.js';
        class CustomElem extends HTMLElement {
          #shadow = this.attachShadow({mode: 'open'});
          render() {
            render(html\`<style>\${unscopedStyles}</style>\`, this.#shadow);
          }
        }
      `,
      filename: 'scripts/eslint_rules/tests/file.ts',
    },
    {
      name: 'allows UI.GlassPane.GlassPane subclass calling this.registerRequiredCSS()',
      code: `
        import unscopedStyles from './resources/no-unscoped-light-dom-styles-unscoped.css.js';
        class MyGlassPane extends UI.GlassPane.GlassPane {
          constructor() {
            super();
            this.registerRequiredCSS(unscopedStyles);
          }
        }
      `,
      filename: 'scripts/eslint_rules/tests/file.ts',
    },
    {
      name: 'allows multi-hop view resolution for useShadowDom: true widget',
      code: `
        import unscopedStyles from './resources/no-unscoped-light-dom-styles-unscoped.css.js';
        function renderRows() {
          return html\`<style>\${unscopedStyles}</style>\`;
        }
        export const DEFAULT_VIEW = () => {
          return renderRows();
        };
        class ShadowWidget {
          constructor() {
            super({useShadowDom: true});
          }
          view = DEFAULT_VIEW;
        }
      `,
      filename: 'scripts/eslint_rules/tests/file.ts',
    },
    {
      name: 'allows unscoped sheet in class extending generic base with ShadowRoot type argument',
      code: `
        import unscopedStyles from './resources/no-unscoped-light-dom-styles-unscoped.css.js';
        class ShadowGenericWidget extends UI.Widget.VBox<ShadowRoot> {
          constructor() {
            super();
          }
          render() {
            return html\`<style>\${unscopedStyles}</style>\`;
          }
        }
      `,
      filename: 'scripts/eslint_rules/tests/file.ts',
    },
    {
      name: 'allows unscoped sheet in class extending Widget with DocumentFragment type argument',
      code: `
        import unscopedStyles from './resources/no-unscoped-light-dom-styles-unscoped.css.js';
        class DocumentFragmentGenericWidget extends UI.Widget.Widget<DocumentFragment> {
          constructor() {
            super();
          }
          render() {
            return html\`<style>\${unscopedStyles}</style>\`;
          }
        }
      `,
      filename: 'scripts/eslint_rules/tests/file.ts',
    },
  ],

  invalid: [
    {
      name: 'reports unscoped sheet in Light DOM widget',
      code: `
        import unscopedStyles from './resources/no-unscoped-light-dom-styles-unscoped.css.js';
        class LightWidget {
          constructor() {
            super();
          }
          render() {
            return html\`<style>\${unscopedStyles}</style>\`;
          }
        }
      `,
      filename: 'scripts/eslint_rules/tests/file.ts',
      errors: [
        {
          messageId: 'unscopedSheet',
          data: {sheet: 'unscopedStyles'},
        },
      ],
    },
    {
      name: 'reports same-file inherited light widget with no constructor injecting unscoped sheet',
      code: `
        import unscopedStyles from './resources/no-unscoped-light-dom-styles-unscoped.css.js';
        class BaseWidget {
          constructor() {
            super();
          }
        }
        class DerivedWidget extends BaseWidget {
          render() {
            return html\`<style>\${unscopedStyles}</style>\`;
          }
        }
      `,
      filename: 'scripts/eslint_rules/tests/file.ts',
      errors: [
        {
          messageId: 'unscopedSheet',
          data: {sheet: 'unscopedStyles'},
        },
      ],
    },
    {
      name: 'reports multi-hop view resolution for light widget',
      code: `
        import unscopedStyles from './resources/no-unscoped-light-dom-styles-unscoped.css.js';
        function renderRows() {
          return html\`<style>\${unscopedStyles}</style>\`;
        }
        export const DEFAULT_VIEW = () => {
          return renderRows();
        };
        class LightWidget {
          constructor() {
            super();
          }
          view = DEFAULT_VIEW;
        }
      `,
      filename: 'scripts/eslint_rules/tests/file.ts',
      errors: [
        {
          messageId: 'unscopedSheet',
          data: {sheet: 'unscopedStyles'},
        },
      ],
    },
    {
      name: 'reports grouped variable declaration VIEW_A, VIEW_B used by light widget',
      code: `
        import unscopedStyles from './resources/no-unscoped-light-dom-styles-unscoped.css.js';
        const VIEW_A = () => html\`<div>A</div>\`,
          VIEW_B = () => html\`<style>\${unscopedStyles}</style>\`;
        class LightWidget {
          constructor() {
            super();
          }
          view = VIEW_B;
        }
      `,
      filename: 'scripts/eslint_rules/tests/file.ts',
      errors: [
        {
          messageId: 'unscopedSheet',
          data: {sheet: 'unscopedStyles'},
        },
      ],
    },
    {
      name: 'reports @media containing plain rules',
      code: `
        import mediaUnscopedStyles from './resources/no-unscoped-light-dom-styles-media-unscoped.css.js';
        class LightWidget {
          constructor() {
            super();
          }
          render() {
            return html\`<style>\${mediaUnscopedStyles}</style>\`;
          }
        }
      `,
      filename: 'scripts/eslint_rules/tests/file.ts',
      errors: [
        {
          messageId: 'unscopedSheet',
          data: {sheet: 'mediaUnscopedStyles'},
        },
      ],
    },
    {
      name: 'reports partially scoped sheet',
      code: `
        import partialStyles from './resources/no-unscoped-light-dom-styles-partial.css.js';
        class LightWidget {
          constructor() {
            super();
          }
          render() {
            return html\`<style>\${partialStyles}</style>\`;
          }
        }
      `,
      filename: 'scripts/eslint_rules/tests/file.ts',
      errors: [
        {
          messageId: 'unscopedSheet',
          data: {sheet: 'partialStyles'},
        },
      ],
    },
    {
      name: 'reports shared namespace sheet without inline wrapper',
      code: `
        import * as UI from './ui.js';
        class LightWidget {
          constructor() {
            super();
          }
          render() {
            return html\`<style>\${UI.inspectorCommonStyles}</style>\`;
          }
        }
      `,
      filename: 'scripts/eslint_rules/tests/file.ts',
      errors: [
        {
          messageId: 'unscopedSharedSheet',
          data: {name: 'UI.inspectorCommonStyles'},
        },
      ],
    },
    {
      name: 'reports inline static <style> text without @scope',
      code: `
        class LightWidget {
          constructor() {
            super();
          }
          render() {
            return html\`<style>.item { margin: 0; }</style>\`;
          }
        }
      `,
      filename: 'scripts/eslint_rules/tests/file.ts',
      errors: [
        {
          messageId: 'unscopedInlineStyle',
        },
      ],
    },
    {
      name: 'reports this.registerRequiredCSS(styles) in Light class',
      code: `
        import unscopedStyles from './resources/no-unscoped-light-dom-styles-unscoped.css.js';
        class LightWidget {
          constructor() {
            super();
            this.registerRequiredCSS(unscopedStyles);
          }
        }
      `,
      filename: 'scripts/eslint_rules/tests/file.ts',
      errors: [
        {
          messageId: 'unscopedSheet',
          data: {sheet: 'unscopedStyles'},
        },
      ],
    },
    {
      name: 'reports appendStyle(this.element, styles)',
      code: `
        import unscopedStyles from './resources/no-unscoped-light-dom-styles-unscoped.css.js';
        class LightWidget {
          element: HTMLElement;
          constructor() {
            UI.DOMUtilities.appendStyle(this.element, unscopedStyles);
          }
        }
      `,
      filename: 'scripts/eslint_rules/tests/file.ts',
      errors: [
        {
          messageId: 'unscopedSheet',
          data: {sheet: 'unscopedStyles'},
        },
      ],
    },
    {
      name: 'reports DEFAULT_VIEW used by Light DOM widget',
      code: `
        import unscopedStyles from './resources/no-unscoped-light-dom-styles-unscoped.css.js';
        export const DEFAULT_VIEW = () => {
          return html\`<style>\${unscopedStyles}</style>\`;
        };
        class LightWidget {
          constructor() {
            super();
          }
          view = DEFAULT_VIEW;
        }
      `,
      filename: 'scripts/eslint_rules/tests/file.ts',
      errors: [
        {
          messageId: 'unscopedSheet',
          data: {sheet: 'unscopedStyles'},
        },
      ],
    },
    {
      name: 'reports only Light widget in file mixing Shadow and Light widgets',
      code: `
        import unscopedStyles from './resources/no-unscoped-light-dom-styles-unscoped.css.js';
        class ShadowWidget {
          constructor() {
            super({useShadowDom: true});
          }
          render() {
            return html\`<style>\${unscopedStyles}</style>\`;
          }
        }
        class LightWidget {
          constructor() {
            super();
          }
          render() {
            return html\`<style>\${unscopedStyles}</style>\`;
          }
        }
      `,
      filename: 'scripts/eslint_rules/tests/file.ts',
      errors: [
        {
          messageId: 'unscopedSheet',
          data: {sheet: 'unscopedStyles'},
        },
      ],
    },
    {
      name: 'reports staleBurndownEntry when burndown-listed file has no findings',
      code: `
        class CleanWidget {
          constructor() {
            super();
          }
        }
      `,
      filename: 'scripts/eslint_rules/tests/clean.ts',
      options: [{burndown: ['scripts/eslint_rules/tests/clean.ts']}],
      errors: [
        {
          messageId: 'staleBurndownEntry',
          data: {file: 'scripts/eslint_rules/tests/clean.ts'},
        },
      ],
    },
    {
      name: 'reports unscoped sheet in class extending generic base with non-ShadowRoot type argument',
      code: `
        import unscopedStyles from './resources/no-unscoped-light-dom-styles-unscoped.css.js';
        class LightGenericWidget extends UI.Widget.VBox<HTMLElement> {
          constructor() {
            super();
          }
          render() {
            return html\`<style>\${unscopedStyles}</style>\`;
          }
        }
      `,
      filename: 'scripts/eslint_rules/tests/file.ts',
      errors: [
        {
          messageId: 'unscopedSheet',
          data: {sheet: 'unscopedStyles'},
        },
      ],
    },
  ],
});

new RuleTester(typeCheckingOptions).run('no-unscoped-light-dom-styles (typed base class resolution)', rule, {
  valid: [
    {
      name: 'allows unscoped sheet in subclass extending ShadowBase from another file',
      code: `
        import unscopedStyles from './scripts/eslint_rules/tests/resources/no-unscoped-light-dom-styles-unscoped.css.js';
        import {ShadowBase} from './scripts/eslint_rules/tests/resources/no-unscoped-light-dom-styles-shadow-base.ts';

        class SubWidget extends ShadowBase {
          constructor() {
            super();
            this.registerRequiredCSS(unscopedStyles);
          }
        }
      `,
      filename: 'file.ts',
    },
    {
      name: 'allows unscoped sheet in multi-hop subclass extending IntermediateBase from another file',
      code: `
        import unscopedStyles from './scripts/eslint_rules/tests/resources/no-unscoped-light-dom-styles-unscoped.css.js';
        import {IntermediateBase} from './scripts/eslint_rules/tests/resources/no-unscoped-light-dom-styles-shadow-chain.ts';

        class MultiHopWidget extends IntermediateBase {
          constructor() {
            super();
            this.registerRequiredCSS(unscopedStyles);
          }
        }
      `,
      filename: 'file.ts',
    },
  ],
  invalid: [
    {
      name: 'reports unscoped sheet in subclass extending LightBase from another file',
      code: `
        import unscopedStyles from './scripts/eslint_rules/tests/resources/no-unscoped-light-dom-styles-unscoped.css.js';
        import {LightBase} from './scripts/eslint_rules/tests/resources/no-unscoped-light-dom-styles-light-base.ts';

        class LightSubWidget extends LightBase {
          constructor() {
            super();
            this.registerRequiredCSS(unscopedStyles);
          }
        }
      `,
      filename: 'file.ts',
      errors: [
        {
          messageId: 'unscopedSheet',
          data: {sheet: 'unscopedStyles'},
        },
      ],
    },
  ],
});

describe('no-unscoped-light-dom-styles (project reference .d.ts resolution)', () => {
  async function lintWithTsconfig(tsconfigPath: string, cwd: string, files: string[]) {
    const parsed = ts.getParsedCommandLineOfConfigFile(tsconfigPath, undefined, {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic(d) {
        throw new Error(ts.flattenDiagnosticMessageText(d.messageText, '\n'));
      },
    });
    assert.isDefined(parsed);
    const program = ts.createProgram({
      rootNames: parsed.fileNames,
      options: parsed.options,
      projectReferences: parsed.projectReferences,
    });

    const eslint = new ESLint({
      cwd,
      overrideConfigFile: true,
      overrideConfig: [
        {
          files: ['**/*.ts'],
          plugins: {
            '@devtools': {
              rules: {
                'no-unscoped-light-dom-styles': rule,
              },
            } as unknown as NonNullable<Linter.Config['plugins']>[string],
          },
          languageOptions: {
            parser: tsParser,
            parserOptions: {
              programs: [program],
            },
          },
          rules: {
            '@devtools/no-unscoped-light-dom-styles': 'error',
          },
        },
      ],
    });

    return await eslint.lintFiles(files);
  }

  it('walks multi-hop Shadow, DocumentFragment/ShadowRoot Widget, and Light/unrelated generic bases through .d.ts files',
     async () => {
       const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'devtools-light-dom-dts-'));
       try {
         const srcDir = path.join(tmpRoot, 'src');
         const genDir = path.join(tmpRoot, 'gen');
         fs.mkdirSync(path.join(srcDir, 'sub'), {recursive: true});
         fs.mkdirSync(path.join(genDir, 'base'), {recursive: true});
         fs.mkdirSync(path.join(genDir, 'sub'), {recursive: true});

         fs.writeFileSync(path.join(srcDir, 'sub', 'unscoped.css'), '.foo { color: red; }\n');
         // Only .d.ts declarations exist for upstream libraries (no upstream .ts sources on disk).
         fs.writeFileSync(
             path.join(genDir, 'base', 'Widget.d.ts'),
             'export declare class Widget<T = HTMLElement> {\n  constructor();\n}\n',
         );
         fs.writeFileSync(
             path.join(genDir, 'base', 'Dialog.d.ts'),
             `import {Widget} from './Widget.js';\nexport declare class Dialog extends Widget {\n  constructor();\n}\n`,
         );
         fs.writeFileSync(
             path.join(genDir, 'base', 'shadow_mid.d.ts'),
             `import {Dialog} from './Dialog.js';\nexport declare class ShadowMid extends Dialog {\n  constructor();\n}\n`,
         );
         fs.writeFileSync(
             path.join(genDir, 'base', 'pure_shadow_base.d.ts'),
             `import {Widget} from './Widget.js';\nexport declare class PureShadowBase extends Widget<ShadowRoot> {\n  constructor();\n}\n`,
         );
         fs.writeFileSync(
             path.join(genDir, 'base', 'pure_shadow_mid.d.ts'),
             `import {PureShadowBase} from './pure_shadow_base.js';\nexport declare class PureShadowMid extends PureShadowBase {\n  constructor();\n}\n`,
         );
         fs.writeFileSync(
             path.join(genDir, 'base', 'doc_fragment_base.d.ts'),
             `import {Widget} from './Widget.js';\ntype FragmentAlias = DocumentFragment;\nexport declare class DocFragmentBase extends Widget<FragmentAlias> {\n  constructor();\n}\n`,
         );
         fs.writeFileSync(
             path.join(genDir, 'base', 'doc_fragment_mid.d.ts'),
             `import {DocFragmentBase} from './doc_fragment_base.js';\nexport declare class DocFragmentMid extends DocFragmentBase {\n  constructor();\n}\n`,
         );
         fs.writeFileSync(
             path.join(genDir, 'base', 'unrelated_generic.d.ts'),
             'export declare class UnrelatedGeneric<T> {\n  constructor();\n  registerRequiredCSS(s: unknown): void;\n}\n',
         );
         fs.writeFileSync(
             path.join(genDir, 'base', 'unrelated_shadow_base.d.ts'),
             `import {UnrelatedGeneric} from './unrelated_generic.js';\nexport declare class UnrelatedShadowBase extends UnrelatedGeneric<ShadowRoot> {\n  constructor();\n}\n`,
         );
         fs.writeFileSync(
             path.join(genDir, 'base', 'light_mid.d.ts'),
             `import {Widget} from './Widget.js';\nexport declare class LightMid extends Widget {\n  constructor();\n}\n`,
         );
         fs.writeFileSync(
             path.join(genDir, 'base', 'base-tsconfig.ref.json'),
             JSON.stringify({
               compilerOptions: {
                 composite: true,
                 declaration: true,
                 emitDeclarationOnly: true,
                 rootDir: '../../src/base',
                 outDir: '.',
                 declarationDir: '.',
               },
               files: [],
             }),
         );

         const shadowSubPath = path.join(srcDir, 'sub', 'shadow_sub.ts');
         const pureShadowSubPath = path.join(srcDir, 'sub', 'pure_shadow_sub.ts');
         const docFragmentSubPath = path.join(srcDir, 'sub', 'doc_fragment_sub.ts');
         const directDocFragmentSubPath = path.join(srcDir, 'sub', 'direct_doc_fragment_sub.ts');
         const unrelatedShadowSubPath = path.join(srcDir, 'sub', 'unrelated_shadow_sub.ts');
         const unrelatedDirectSubPath = path.join(srcDir, 'sub', 'unrelated_direct_sub.ts');
         const lightSubPath = path.join(srcDir, 'sub', 'light_sub.ts');
         fs.writeFileSync(
             shadowSubPath,
             [
               `import unscopedStyles from './unscoped.css.js';`,
               `import {ShadowMid} from '../base/shadow_mid.js';`,
               'export class ShadowSub extends ShadowMid {',
               '  constructor() {',
               '    super();',
               '    this.registerRequiredCSS(unscopedStyles);',
               '  }',
               '}',
             ].join('\n'),
         );
         fs.writeFileSync(
             pureShadowSubPath,
             [
               `import unscopedStyles from './unscoped.css.js';`,
               `import {PureShadowMid} from '../base/pure_shadow_mid.js';`,
               'export class PureShadowSub extends PureShadowMid {',
               '  constructor() {',
               '    super();',
               '    this.registerRequiredCSS(unscopedStyles);',
               '  }',
               '}',
             ].join('\n'),
         );
         fs.writeFileSync(
             docFragmentSubPath,
             [
               `import unscopedStyles from './unscoped.css.js';`,
               `import {DocFragmentMid} from '../base/doc_fragment_mid.js';`,
               'export class DocFragmentSub extends DocFragmentMid {',
               '  constructor() {',
               '    super();',
               '    this.registerRequiredCSS(unscopedStyles);',
               '  }',
               '}',
             ].join('\n'),
         );
         fs.writeFileSync(
             directDocFragmentSubPath,
             [
               `import unscopedStyles from './unscoped.css.js';`,
               `import {Widget} from '../base/Widget.js';`,
               'export class DirectDocFragmentSub extends Widget<DocumentFragment> {',
               '  constructor() {',
               '    super();',
               '    this.registerRequiredCSS(unscopedStyles);',
               '  }',
               '}',
             ].join('\n'),
         );
         fs.writeFileSync(
             unrelatedShadowSubPath,
             [
               `import unscopedStyles from './unscoped.css.js';`,
               `import {UnrelatedShadowBase} from '../base/unrelated_shadow_base.js';`,
               'export class UnrelatedShadowSub extends UnrelatedShadowBase {',
               '  constructor() {',
               '    super();',
               '    this.registerRequiredCSS(unscopedStyles);',
               '  }',
               '}',
             ].join('\n'),
         );
         fs.writeFileSync(
             unrelatedDirectSubPath,
             [
               `import unscopedStyles from './unscoped.css.js';`,
               `import {UnrelatedGeneric} from '../base/unrelated_generic.js';`,
               'export class UnrelatedDirectSub extends UnrelatedGeneric<ShadowRoot> {',
               '  constructor() {',
               '    super();',
               '    this.registerRequiredCSS(unscopedStyles);',
               '  }',
               '}',
             ].join('\n'),
         );
         fs.writeFileSync(
             lightSubPath,
             [
               `import unscopedStyles from './unscoped.css.js';`,
               `import {LightMid} from '../base/light_mid.js';`,
               'export class LightSub extends LightMid {',
               '  constructor() {',
               '    super();',
               '    this.registerRequiredCSS(unscopedStyles);',
               '  }',
               '}',
             ].join('\n'),
         );

         const subTsconfigPath = path.join(genDir, 'sub', 'sub-tsconfig.json');
         fs.writeFileSync(
             subTsconfigPath,
             JSON.stringify({
               compilerOptions: {
                 module: 'esnext',
                 moduleResolution: 'bundler',
                 disableSourceOfProjectReferenceRedirect: true,
                 rootDir: '../../src/sub',
                 rootDirs: ['../../src', '..'],
                 outDir: '.',
               },
               files: [
                 '../../src/sub/shadow_sub.ts',
                 '../../src/sub/pure_shadow_sub.ts',
                 '../../src/sub/doc_fragment_sub.ts',
                 '../../src/sub/direct_doc_fragment_sub.ts',
                 '../../src/sub/unrelated_shadow_sub.ts',
                 '../../src/sub/unrelated_direct_sub.ts',
                 '../../src/sub/light_sub.ts',
               ],
               references: [{path: '../base/base-tsconfig.ref.json'}],
             }),
         );

         const results = await lintWithTsconfig(subTsconfigPath, srcDir, [
           shadowSubPath,
           pureShadowSubPath,
           docFragmentSubPath,
           directDocFragmentSubPath,
           unrelatedShadowSubPath,
           unrelatedDirectSubPath,
           lightSubPath,
         ]);
         const shadowResult = results.find(r => r.filePath === shadowSubPath);
         const pureShadowResult = results.find(r => r.filePath === pureShadowSubPath);
         const docFragmentResult = results.find(r => r.filePath === docFragmentSubPath);
         const directDocFragmentResult = results.find(r => r.filePath === directDocFragmentSubPath);
         const unrelatedShadowResult = results.find(r => r.filePath === unrelatedShadowSubPath);
         const unrelatedDirectResult = results.find(r => r.filePath === unrelatedDirectSubPath);
         const lightResult = results.find(r => r.filePath === lightSubPath);
         assert.isDefined(shadowResult);
         assert.isDefined(pureShadowResult);
         assert.isDefined(docFragmentResult);
         assert.isDefined(directDocFragmentResult);
         assert.isDefined(unrelatedShadowResult);
         assert.isDefined(unrelatedDirectResult);
         assert.isDefined(lightResult);
         assert.isEmpty(shadowResult.messages);
         assert.isEmpty(pureShadowResult.messages);
         assert.isEmpty(docFragmentResult.messages);
         assert.isEmpty(directDocFragmentResult.messages);
         assert.lengthOf(unrelatedShadowResult.messages, 1);
         assert.strictEqual(unrelatedShadowResult.messages[0].messageId, 'unscopedSheet');
         assert.lengthOf(unrelatedDirectResult.messages, 1);
         assert.strictEqual(unrelatedDirectResult.messages[0].messageId, 'unscopedSheet');
         assert.lengthOf(lightResult.messages, 1);
         assert.strictEqual(lightResult.messages[0].messageId, 'unscopedSheet');
       } finally {
         fs.rmSync(tmpRoot, {recursive: true, force: true});
       }
     });
});

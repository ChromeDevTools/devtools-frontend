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
  async function lintWithTsconfig(
      tsconfigPath: string,
      cwd: string,
      files: string[],
      sharedDtsCache?: {
        files: Map<string, ts.SourceFile>,
        hits: Set<string>,
        parsedConfigs?: Map<string, ts.ParsedCommandLine>,
        parsedConfigHits?: Set<string>,
      },
  ) {
    const parsed = ts.getParsedCommandLineOfConfigFile(tsconfigPath, undefined, {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic(d) {
        throw new Error(ts.flattenDiagnosticMessageText(d.messageText, '\n'));
      },
    });
    assert.isDefined(parsed);
    let host: ts.CompilerHost|undefined;
    if (sharedDtsCache) {
      const compilerHost = ts.createCompilerHost(parsed.options);
      const origGetSourceFile = compilerHost.getSourceFile.bind(compilerHost);
      compilerHost.getSourceFile = (fileName, languageVersionOrOptions, onError, shouldCreateNewSourceFile) => {
        if (!shouldCreateNewSourceFile && fileName.endsWith('.d.ts')) {
          const key = compilerHost.getCanonicalFileName(fileName);
          const cached = sharedDtsCache.files.get(key);
          if (cached) {
            sharedDtsCache.hits.add(key);
            return cached;
          }
          const sf = origGetSourceFile(fileName, languageVersionOrOptions, onError, shouldCreateNewSourceFile);
          if (sf) {
            sharedDtsCache.files.set(key, sf);
          }
          return sf;
        }
        return origGetSourceFile(fileName, languageVersionOrOptions, onError, shouldCreateNewSourceFile);
      };
      if (sharedDtsCache.parsedConfigs) {
        const parsedConfigs = sharedDtsCache.parsedConfigs;
        const parsedConfigHits = sharedDtsCache.parsedConfigHits;
        compilerHost.getParsedCommandLine = fileName => {
          const key = compilerHost.getCanonicalFileName(fileName);
          if (parsedConfigs.has(key)) {
            parsedConfigHits?.add(key);
            return parsedConfigs.get(key);
          }
          const refParsed = ts.getParsedCommandLineOfConfigFile(fileName, undefined, {
            ...ts.sys,
            onUnRecoverableConfigFileDiagnostic() {},
          });
          if (refParsed) {
            parsedConfigs.set(key, refParsed);
          }
          return refParsed;
        };
      }
      host = compilerHost;
    }
    const program = ts.createProgram({
      rootNames: parsed.fileNames,
      options: parsed.options,
      projectReferences: parsed.projectReferences,
      host,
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

  function createProjectReferenceSourceFixture() {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'devtools-light-dom-projrefs-'));
    // Nest gen/ inside repoRoot (matching standalone out/Default/gen inside the checkout).
    const repoRoot = path.join(tmpRoot, 'repo');
    const genDir = path.join(repoRoot, 'out', 'Default', 'gen');
    fs.mkdirSync(path.join(repoRoot, 'base'), {recursive: true});
    fs.mkdirSync(path.join(repoRoot, 'sub'), {recursive: true});
    fs.mkdirSync(path.join(genDir, 'base'), {recursive: true});
    fs.mkdirSync(path.join(genDir, 'gen_base'), {recursive: true});
    fs.mkdirSync(path.join(genDir, 'sub'), {recursive: true});

    fs.writeFileSync(path.join(repoRoot, 'sub', 'unscoped.css'), '.foo { color: red; }\n');

    // Upstream .ts sources on disk (constructor / attachShadow bodies exist only here).
    fs.writeFileSync(
        path.join(repoRoot, 'base', 'Widget.ts'),
        'export class Widget {\n  constructor(_opts?: {useShadowDom?: boolean}) {}\n  registerRequiredCSS(_s: unknown): void {}\n}\n',
    );
    fs.writeFileSync(
        path.join(repoRoot, 'base', 'custom_shadow_base.ts'),
        [
          `import {Widget} from './Widget.js';`,
          'export class CustomShadowBase extends Widget {',
          '  constructor() {',
          '    super({useShadowDom: true});',
          '  }',
          '}',
        ].join('\n'),
    );
    fs.writeFileSync(
        path.join(repoRoot, 'base', 'custom_shadow_mid.ts'),
        [
          `import {CustomShadowBase} from './custom_shadow_base.js';`,
          'export class CustomShadowMid extends CustomShadowBase {',
          '  constructor() {',
          '    super();',
          '  }',
          '}',
        ].join('\n'),
    );
    fs.writeFileSync(
        path.join(repoRoot, 'base', 'custom_element_shadow_base.ts'),
        [
          'export class CustomElementShadowBase {',
          '  readonly #shadow = this.attachShadow({mode: \'open\'});',
          '  attachShadow(_init: {mode: string}): unknown { return null; }',
          '  registerRequiredCSS(_s: unknown): void {}',
          '}',
        ].join('\n'),
    );
    fs.writeFileSync(
        path.join(repoRoot, 'base', 'custom_light_base.ts'),
        [
          `import {Widget} from './Widget.js';`,
          'export class CustomLightBase extends Widget {',
          '  constructor() {',
          '    super();',
          '  }',
          '}',
        ].join('\n'),
    );

    // Emitted .d.ts files in gen/base/ (constructor bodies and field initializers stripped).
    fs.writeFileSync(
        path.join(genDir, 'base', 'Widget.d.ts'),
        'export declare class Widget {\n  constructor(opts?: {useShadowDom?: boolean});\n  registerRequiredCSS(s: unknown): void;\n}\n',
    );
    fs.writeFileSync(
        path.join(genDir, 'base', 'custom_shadow_base.d.ts'),
        `import {Widget} from './Widget.js';\nexport declare class CustomShadowBase extends Widget {\n  constructor();\n}\n`,
    );
    fs.writeFileSync(
        path.join(genDir, 'base', 'custom_shadow_mid.d.ts'),
        `import {CustomShadowBase} from './custom_shadow_base.js';\nexport declare class CustomShadowMid extends CustomShadowBase {\n  constructor();\n}\n`,
    );
    fs.writeFileSync(
        path.join(genDir, 'base', 'custom_element_shadow_base.d.ts'),
        'export declare class CustomElementShadowBase {\n  attachShadow(init: {mode: string}): unknown;\n  registerRequiredCSS(s: unknown): void;\n}\n',
    );
    fs.writeFileSync(
        path.join(genDir, 'base', 'custom_light_base.d.ts'),
        `import {Widget} from './Widget.js';\nexport declare class CustomLightBase extends Widget {\n  constructor();\n}\n`,
    );
    fs.writeFileSync(
        path.join(genDir, 'base', 'base-tsconfig.ref.json'),
        JSON.stringify({
          compilerOptions: {
            composite: true,
            declaration: true,
            emitDeclarationOnly: true,
            rootDir: '../../../../base',
            outDir: '.',
            declarationDir: '.',
          },
          files: [
            '../../../../base/Widget.ts',
            '../../../../base/custom_shadow_base.ts',
            '../../../../base/custom_shadow_mid.ts',
            '../../../../base/custom_element_shadow_base.ts',
            '../../../../base/custom_light_base.ts',
          ],
        }),
    );

    // Generated source target with rootDir = target_gen_dir (sibling .ts and .d.ts in gen/).
    fs.writeFileSync(
        path.join(genDir, 'gen_base', 'generated_shadow_base.ts'),
        [
          `import {Widget} from '../base/Widget.js';`,
          'export class GeneratedShadowBase extends Widget {',
          '  constructor() {',
          '    super({useShadowDom: true});',
          '  }',
          '}',
        ].join('\n'),
    );
    fs.writeFileSync(
        path.join(genDir, 'gen_base', 'generated_shadow_base.d.ts'),
        `import {Widget} from '../base/Widget.js';\nexport declare class GeneratedShadowBase extends Widget {\n  constructor();\n}\n`,
    );
    fs.writeFileSync(
        path.join(genDir, 'gen_base', 'gen_base-tsconfig.ref.json'),
        JSON.stringify({
          compilerOptions: {
            composite: true,
            declaration: true,
            emitDeclarationOnly: true,
            rootDir: '.',
            outDir: '.',
            declarationDir: '.',
          },
          files: ['generated_shadow_base.ts'],
          references: [{path: '../base/base-tsconfig.ref.json'}],
        }),
    );

    const shadowSubPath = path.join(repoRoot, 'sub', 'custom_shadow_sub.ts');
    const elementSubPath = path.join(repoRoot, 'sub', 'custom_element_sub.ts');
    const generatedSubPath = path.join(repoRoot, 'sub', 'generated_shadow_sub.ts');
    const lightSubPath = path.join(repoRoot, 'sub', 'custom_light_sub.ts');
    fs.writeFileSync(
        shadowSubPath,
        [
          `import unscopedStyles from './unscoped.css.js';`,
          `import {CustomShadowMid} from '../base/custom_shadow_mid.js';`,
          'export class CustomShadowSub extends CustomShadowMid {',
          '  constructor() {',
          '    super();',
          '    this.registerRequiredCSS(unscopedStyles);',
          '  }',
          '}',
        ].join('\n'),
    );
    fs.writeFileSync(
        elementSubPath,
        [
          `import unscopedStyles from './unscoped.css.js';`,
          `import {CustomElementShadowBase} from '../base/custom_element_shadow_base.js';`,
          'export class CustomElementSub extends CustomElementShadowBase {',
          '  constructor() {',
          '    super();',
          '    this.registerRequiredCSS(unscopedStyles);',
          '  }',
          '}',
        ].join('\n'),
    );
    fs.writeFileSync(
        generatedSubPath,
        [
          `import unscopedStyles from './unscoped.css.js';`,
          `import {GeneratedShadowBase} from '../gen_base/generated_shadow_base.js';`,
          'export class GeneratedShadowSub extends GeneratedShadowBase {',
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
          `import {CustomLightBase} from '../base/custom_light_base.js';`,
          'export class CustomLightSub extends CustomLightBase {',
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
            rootDir: '../../../../sub',
            rootDirs: ['../../../..', '..'],
            outDir: '.',
          },
          files: [
            '../../../../sub/custom_shadow_sub.ts',
            '../../../../sub/custom_element_sub.ts',
            '../../../../sub/generated_shadow_sub.ts',
            '../../../../sub/custom_light_sub.ts',
          ],
          references: [
            {path: '../base/base-tsconfig.ref.json'},
            {path: '../gen_base/gen_base-tsconfig.ref.json'},
          ],
        }),
    );

    return {
      repoRoot,
      genDir,
      subTsconfigPath,
      shadowSubPath,
      elementSubPath,
      generatedSubPath,
      lightSubPath,
      cleanup: () => fs.rmSync(tmpRoot, {recursive: true, force: true}),
    };
  }

  it('resolves non-Dialog and generated-sibling cross-library Shadow DOM bases back to .ts via project references',
     async () => {
       const fixture = createProjectReferenceSourceFixture();
       try {
         const dtsCache = {files: new Map<string, ts.SourceFile>(), hits: new Set<string>()};
         const results = await lintWithTsconfig(
             fixture.subTsconfigPath,
             fixture.repoRoot,
             [fixture.shadowSubPath, fixture.elementSubPath, fixture.generatedSubPath, fixture.lightSubPath],
             dtsCache,
         );
         assert.isTrue(
             [...dtsCache.files.keys()].some(f => f.replaceAll('\\', '/').endsWith('/base/custom_shadow_base.d.ts')),
             'Expected program to resolve referenced base class via .d.ts',
         );
         assert.isTrue(
             [...dtsCache.files.keys()].some(
                 f => f.replaceAll('\\', '/').endsWith('/gen_base/generated_shadow_base.d.ts')),
             'Expected program to resolve generated sibling base class via .d.ts',
         );
         const shadowResult = results.find(r => r.filePath === fixture.shadowSubPath);
         const elementResult = results.find(r => r.filePath === fixture.elementSubPath);
         const generatedResult = results.find(r => r.filePath === fixture.generatedSubPath);
         const lightResult = results.find(r => r.filePath === fixture.lightSubPath);
         assert.isDefined(shadowResult);
         assert.isDefined(elementResult);
         assert.isDefined(generatedResult);
         assert.isDefined(lightResult);
         assert.isEmpty(shadowResult.messages);
         assert.isEmpty(elementResult.messages);
         assert.isEmpty(generatedResult.messages);
         assert.lengthOf(lightResult.messages, 1);
         assert.strictEqual(lightResult.messages[0].messageId, 'unscopedSheet');
       } finally {
         fixture.cleanup();
       }
     });

  it('isolates per-program .d.ts shadow caches across programs sharing SourceFiles', async () => {
    const fixture = createProjectReferenceSourceFixture();
    try {
      const noRefSubPath = path.join(fixture.repoRoot, 'sub', 'no_ref_sub.ts');
      fs.writeFileSync(
          noRefSubPath,
          `import unscopedStyles from './unscoped.css.js';\nimport {CustomShadowMid} from '../out/Default/gen/base/custom_shadow_mid.js';\nexport class NoRefSub extends CustomShadowMid {\n  constructor() { super(); this.registerRequiredCSS(unscopedStyles); }\n}\n`,
      );
      const noRefTsconfig = path.join(fixture.genDir, 'sub', 'no-ref-tsconfig.json');
      fs.writeFileSync(
          noRefTsconfig,
          JSON.stringify({
            compilerOptions: {
              module: 'esnext',
              moduleResolution: 'bundler',
              disableSourceOfProjectReferenceRedirect: true,
              outDir: '.',
            },
            files: ['../../../../sub/no_ref_sub.ts'],
          }),
      );

      // Share .d.ts SourceFiles across both programs (as type_aware_lint_worker does).
      const sharedDtsCache = {files: new Map<string, ts.SourceFile>(), hits: new Set<string>()};

      // Program 1 has no project reference for base/, so custom_shadow_base.d.ts cannot map to .ts and reports an error.
      const firstResults = await lintWithTsconfig(noRefTsconfig, fixture.repoRoot, [noRefSubPath], sharedDtsCache);
      assert.lengthOf(firstResults[0].messages, 1);
      assert.strictEqual(firstResults[0].messages[0].messageId, 'unscopedSheet');

      // Program 2 reuses the exact same custom_shadow_mid.d.ts and custom_shadow_base.d.ts SourceFiles
      // with project references configured and resolves the Shadow DOM base cleanly.
      const secondResults =
          await lintWithTsconfig(fixture.subTsconfigPath, fixture.repoRoot, [fixture.shadowSubPath], sharedDtsCache);
      assert.isTrue(
          [...sharedDtsCache.hits].some(hit => hit.replaceAll('\\', '/').endsWith('/base/custom_shadow_base.d.ts')),
          'Expected second program to reuse the cached custom_shadow_base.d.ts SourceFile',
      );
      assert.isEmpty(secondResults[0].messages);
    } finally {
      fixture.cleanup();
    }
  });

  it('resolves .d.ts base classes across transitive project references and shared ParsedCommandLines', async () => {
    const fixture = createProjectReferenceSourceFixture();
    try {
      fs.mkdirSync(path.join(fixture.repoRoot, 'mid'), {recursive: true});
      fs.mkdirSync(path.join(fixture.genDir, 'mid'), {recursive: true});

      // mid/ references base/, and its classes inherit from base/ without calling super({useShadowDom: true}) themselves.
      fs.writeFileSync(
          path.join(fixture.repoRoot, 'mid', 'transitive_shadow_mid.ts'),
          [
            `import {CustomShadowBase} from '../base/custom_shadow_base.js';`,
            'export class TransitiveShadowMid extends CustomShadowBase {',
            '  constructor() {',
            '    super();',
            '  }',
            '}',
          ].join('\n'),
      );
      fs.writeFileSync(
          path.join(fixture.repoRoot, 'mid', 'transitive_light_mid.ts'),
          [
            `import {CustomLightBase} from '../base/custom_light_base.js';`,
            'export class TransitiveLightMid extends CustomLightBase {',
            '  constructor() {',
            '    super();',
            '  }',
            '}',
          ].join('\n'),
      );
      fs.writeFileSync(
          path.join(fixture.genDir, 'mid', 'transitive_shadow_mid.d.ts'),
          `import {CustomShadowBase} from '../base/custom_shadow_base.js';\nexport declare class TransitiveShadowMid extends CustomShadowBase {\n  constructor();\n}\n`,
      );
      fs.writeFileSync(
          path.join(fixture.genDir, 'mid', 'transitive_light_mid.d.ts'),
          `import {CustomLightBase} from '../base/custom_light_base.js';\nexport declare class TransitiveLightMid extends CustomLightBase {\n  constructor();\n}\n`,
      );
      fs.writeFileSync(
          path.join(fixture.genDir, 'mid', 'mid-tsconfig.ref.json'),
          JSON.stringify({
            compilerOptions: {
              composite: true,
              declaration: true,
              emitDeclarationOnly: true,
              rootDir: '../../../../mid',
              outDir: '.',
              declarationDir: '.',
            },
            files: [
              '../../../../mid/transitive_shadow_mid.ts',
              '../../../../mid/transitive_light_mid.ts',
            ],
            references: [{path: '../base/base-tsconfig.ref.json'}],
          }),
      );

      const transitiveShadowSubPath = path.join(fixture.repoRoot, 'sub', 'transitive_shadow_sub.ts');
      const transitiveLightSubPath = path.join(fixture.repoRoot, 'sub', 'transitive_light_sub.ts');
      fs.writeFileSync(
          transitiveShadowSubPath,
          [
            `import unscopedStyles from './unscoped.css.js';`,
            `import {TransitiveShadowMid} from '../mid/transitive_shadow_mid.js';`,
            'export class TransitiveShadowSub extends TransitiveShadowMid {',
            '  constructor() {',
            '    super();',
            '    this.registerRequiredCSS(unscopedStyles);',
            '  }',
            '}',
          ].join('\n'),
      );
      fs.writeFileSync(
          transitiveLightSubPath,
          [
            `import unscopedStyles from './unscoped.css.js';`,
            `import {TransitiveLightMid} from '../mid/transitive_light_mid.js';`,
            'export class TransitiveLightSub extends TransitiveLightMid {',
            '  constructor() {',
            '    super();',
            '    this.registerRequiredCSS(unscopedStyles);',
            '  }',
            '}',
          ].join('\n'),
      );

      // sub references ONLY mid/ (not base/ directly); reaching base/'s .ts source requires traversing ref.references.
      const transitiveSubTsconfig = path.join(fixture.genDir, 'sub', 'transitive-sub-tsconfig.json');
      fs.writeFileSync(
          transitiveSubTsconfig,
          JSON.stringify({
            compilerOptions: {
              module: 'esnext',
              moduleResolution: 'bundler',
              disableSourceOfProjectReferenceRedirect: true,
              rootDir: '../../../../sub',
              rootDirs: ['../../../..', '..'],
              outDir: '.',
            },
            files: [
              '../../../../sub/transitive_shadow_sub.ts',
              '../../../../sub/transitive_light_sub.ts',
            ],
            references: [{path: '../mid/mid-tsconfig.ref.json'}],
          }),
      );

      const sharedCache = {
        files: new Map<string, ts.SourceFile>(),
        hits: new Set<string>(),
        parsedConfigs: new Map<string, ts.ParsedCommandLine>(),
        parsedConfigHits: new Set<string>(),
      };
      const transitiveResults = await lintWithTsconfig(
          transitiveSubTsconfig,
          fixture.repoRoot,
          [transitiveShadowSubPath, transitiveLightSubPath],
          sharedCache,
      );
      assert.isTrue(
          [...sharedCache.files.keys()].some(f => f.replaceAll('\\', '/').endsWith('/mid/transitive_shadow_mid.d.ts')),
          'Expected program to resolve intermediate base class via .d.ts',
      );
      assert.isTrue(
          [...sharedCache.files.keys()].some(f => f.replaceAll('\\', '/').endsWith('/base/custom_shadow_base.d.ts')),
          'Expected program to resolve transitive base class via .d.ts',
      );
      assert.isTrue(
          [...sharedCache.parsedConfigs.keys()].some(
              f => f.replaceAll('\\', '/').endsWith('/base/base-tsconfig.ref.json')),
          'Expected transitive base project reference config to be parsed via host.getParsedCommandLine',
      );
      const transitiveShadowResult = transitiveResults.find(r => r.filePath === transitiveShadowSubPath);
      const transitiveLightResult = transitiveResults.find(r => r.filePath === transitiveLightSubPath);
      assert.isDefined(transitiveShadowResult);
      assert.isDefined(transitiveLightResult);
      assert.isEmpty(transitiveShadowResult.messages);
      assert.lengthOf(transitiveLightResult.messages, 1);
      assert.strictEqual(transitiveLightResult.messages[0].messageId, 'unscopedSheet');

      // A second program sharing the same cached ParsedCommandLine for base/ reuses its cached .d.ts -> .ts map.
      const directResults =
          await lintWithTsconfig(fixture.subTsconfigPath, fixture.repoRoot, [fixture.shadowSubPath], sharedCache);
      assert.isTrue(
          [...sharedCache.parsedConfigHits].some(f => f.replaceAll('\\', '/').endsWith('/base/base-tsconfig.ref.json')),
          'Expected second program to reuse the cached base ParsedCommandLine',
      );
      assert.isEmpty(directResults[0].messages);
    } finally {
      fixture.cleanup();
    }
  });
});

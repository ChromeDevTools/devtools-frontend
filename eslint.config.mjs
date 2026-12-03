// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import stylisticPlugin from '@stylistic/eslint-plugin';
import {defineConfig, globalIgnores} from 'eslint/config';
import eslintPlugin from 'eslint-plugin-eslint-plugin';
import importPlugin from 'eslint-plugin-import';
import jsdocPlugin from 'eslint-plugin-jsdoc';
import litPlugin from 'eslint-plugin-lit';
import mochaPlugin from 'eslint-plugin-mocha';
import globals from 'globals';
import {join} from 'node:path';
import typescriptEslint from 'typescript-eslint';

import devToolsPlugin from './scripts/eslint_rules/plugin.mjs';

export default defineConfig([
  globalIgnores([
    // Git submodules that are not in third_party
    'build/',
    'buildtools/',

    // Don't include the common build directory
    'out/',
    // Don't include third party code
    'third_party/',
    'for_agents/',

    'front_end/diff/diff_match_patch.js',
    'front_end/models/javascript_metadata/NativeFunctions.ts',
    // Any third_party addition has its source code checked out into
    // third_party/X/package, so we ignore that code as it's not code we author or
    // own.
    'front_end/third_party/*/package/',
    // Any JS files are also not authored by devtools-frontend, so we ignore those.
    'front_end/third_party/**/*',
    // Lighthouse doesn't have a package/ folder but has other nested folders, so
    // we ignore any folders within the lighthouse directory.
    'front_end/third_party/lighthouse/*/',
    // The CodeMirror bundle file is auto-generated and rolled-up as part of the',
    // install script, so we don't need to lint it.
    'front_end/third_party/codemirror.next/bundle.ts',
    // Lit lib files are auto-generated and rolled up as part of the install script.
    'front_end/third_party/lit/src/*.ts',
    // @puppeteer/replay is auto-generated.
    'front_end/third_party/puppeteer-replay/**/*.ts',
    // Third party code we did not author for extensions
    'extensions/cxx_debugging/third_party/**/*',

    '**/node_modules',
    'scripts/build/typescript/tests',
    'scripts/migration/**/*.js',
    'scripts/protocol_typescript/*.js',
    'scripts/deps/tests/fixtures',
    'scripts/gn_deps_verifier/tests/fixtures',
    'test/**/fixtures/',
    'test/ai_evals/eval_data/',
    'test/e2e/**/*.js',
    'test/shared/**/*.js',
    'extensions/cxx_debugging/tests/inputs/',
  ]),
  {
    name: 'JavaScript files',
    plugins: {
      '@typescript-eslint': typescriptEslint.plugin,
      '@stylistic': stylisticPlugin,
      '@eslint-plugin': eslintPlugin,
      mocha: mochaPlugin,
      '@devtools': devToolsPlugin,
      import: importPlugin,
      jsdoc: jsdocPlugin,
      lit: litPlugin,
    },

    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.browser,
      },
    },

    linterOptions: {
      reportUnusedDisableDirectives: 'error',
      reportUnusedInlineConfigs: 'error',
    },

    rules: {
      // syntax preferences
      '@stylistic/quotes': [
        'error',
        'single',
        {
          avoidEscape: true,
          allowTemplateLiterals: 'always',
        },
      ],

      '@stylistic/semi': 'error',
      '@stylistic/no-extra-semi': 'error',
      '@stylistic/comma-style': ['error', 'last'],
      '@stylistic/comma-dangle': ['error', 'always-multiline'],
      '@stylistic/wrap-iife': ['error', 'inside'],

      '@stylistic/spaced-comment': [
        'error',
        'always',
        {
          markers: ['*'],
        },
      ],

      eqeqeq: 'error',

      'accessor-pairs': [
        'error',
        {
          getWithoutSet: false,
          setWithoutGet: false,
        },
      ],

      curly: 'error',
      '@stylistic/new-parens': 'error',
      '@stylistic/function-call-spacing': 'error',
      '@stylistic/arrow-parens': ['error', 'as-needed'],
      '@stylistic/eol-last': 'error',
      'object-shorthand': ['error', 'properties'],
      'no-useless-rename': 'error',

      // anti-patterns
      'no-caller': 'error',
      'no-case-declarations': 'error',
      'no-cond-assign': 'error',

      'no-console': [
        'error',
        {
          allow: [
            'assert',
            'context',
            'error',
            'timeStamp',
            'time',
            'timeEnd',
            'warn',
          ],
        },
      ],

      'no-debugger': 'error',
      'no-dupe-keys': 'error',
      'no-duplicate-case': 'error',

      'no-else-return': [
        'error',
        {
          allowElseIf: false,
        },
      ],

      'no-empty': [
        'error',
        {
          allowEmptyCatch: true,
        },
      ],
      'no-lonely-if': 'error',

      'no-empty-character-class': 'error',
      'no-global-assign': 'error',
      'no-implied-eval': 'error',
      'no-labels': 'error',
      'no-multi-str': 'error',
      'no-object-constructor': 'error',
      'no-octal-escape': 'error',
      'no-self-compare': 'error',
      'no-shadow-restricted-names': 'error',
      'no-unreachable': 'error',
      'no-unsafe-negation': 'error',

      'no-unused-vars': [
        'error',
        {
          args: 'none',
          vars: 'local',
        },
      ],

      'no-var': 'error',
      'no-with': 'error',
      'prefer-const': 'error',
      radix: 'error',
      'valid-typeof': 'error',
      'no-return-assign': ['error', 'always'],
      'no-implicit-coercion': ['error', {allow: ['!!']}],

      'no-array-constructor': 'error',

      // es2015 features
      'require-yield': 'error',
      '@stylistic/template-curly-spacing': ['error', 'never'],

      // file whitespace
      '@stylistic/no-multiple-empty-lines': [
        'error',
        {
          max: 1,
        },
      ],
      '@stylistic/no-mixed-spaces-and-tabs': 'error',
      '@stylistic/no-trailing-spaces': 'error',
      '@stylistic/linebreak-style': ['error', 'unix'],

      /**
       * Disabled, aspirational rules
       */
      '@stylistic/indent': [
        'off',
        2,
        {
          SwitchCase: 1,
          CallExpression: {
            arguments: 2,
          },
          MemberExpression: 2,
        },
      ],

      // brace-style is disabled, as eslint cannot enforce 1tbs as default, but allman for functions
      '@stylistic/brace-style': [
        'off',
        'allman',
        {
          allowSingleLine: true,
        },
      ],

      // key-spacing is disabled, as some objects use value-aligned spacing, some not.
      '@stylistic/key-spacing': [
        'off',
        {
          beforeColon: false,
          afterColon: true,
          align: 'value',
        },
      ],

      '@stylistic/quote-props': ['error', 'as-needed'],

      // no-implicit-globals will prevent accidental globals
      'no-implicit-globals': 'off',
      'no-unused-private-class-members': 'error',
      'no-useless-constructor': 'error',

      // Sort imports first
      'import/first': 'error',
      // Closure does not properly typecheck default exports
      'no-restricted-syntax': [
        'error',
        {
          selector: 'ExportDefaultDeclaration',
          message: 'Default exports are not allowed. Use named exports instead.',
        },
      ],
      /**
       * Catch duplicate import paths. For example this would catch the following example:
       * import {Foo} from './foo.js'
       * import * as FooModule from './foo.js'
       **/
      'import/no-duplicates': 'error',
      /**
       * Provides more consistency in the imports.
       */
      'import/order': [
        'error',
        {
          // We need to group the builtin and external as clang-format
          // can't differentiate the two
          groups: [['builtin', 'external'], 'parent', 'sibling', 'index'],
          'newlines-between': 'always',
          // clang-format has it's own logic overriding this
          named: false,
          alphabetize: {
            order: 'asc',
            caseInsensitive: true,
          },
        },
      ],
      'import/enforce-node-protocol-usage': ['error', 'always'],
      // Try to spot '// console.log()' left over from debugging
      '@devtools/no-commented-out-console': 'error',
      // Prevent imports being commented out rather than deleted.
      '@devtools/no-commented-out-import': 'error',
      /**
       * Enforce some consistency and usefulness of JSDoc comments, to make sure
       * we actually benefit from them.
       */
      'jsdoc/check-alignment': 'error',
      'jsdoc/check-tag-names': [
        'error',
        {
          definedTags: [
            'attribute',  // @attribute is used by lit-analyzer (through web-component-analyzer)
            'meaning',    // @meaning is used by localization
          ],
        },
      ],
      'jsdoc/empty-tags': 'error',
      'jsdoc/multiline-blocks': 'error',
      'jsdoc/no-bad-blocks': 'error',
      'jsdoc/no-blank-blocks': [
        'error',
        {
          enableFixer: true,
        },
      ],
      'jsdoc/require-asterisk-prefix': 'error',
      'jsdoc/require-param-name': 'error',
      'jsdoc/require-hyphen-before-param-description': ['error', 'never'],
      'jsdoc/sort-tags': 'error',
    },
  },
  {
    name: 'TypeScript files',
    files: ['**/*.ts'],

    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',

      parser: typescriptEslint.parser,
      parserOptions: {
        allowAutomaticSingleRunInference: true,
        project: join(
            import.meta.dirname,
            'config',
            'typescript',
            'tsconfig.eslint.json',
            ),
      },
    },

    rules: {
      '@typescript-eslint/array-type': [
        'error',
        {
          default: 'array-simple',
        },
      ],
      '@typescript-eslint/no-explicit-any': [
        'error',
        {
          ignoreRestArgs: true,
        },
      ],

      '@typescript-eslint/explicit-member-accessibility': [
        'error',
        {
          accessibility: 'no-public',
        },
      ],

      // run just the TypeScript unused-vars rule, else we get duplicate errors
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          ignoreUsingDeclarations: true,
        },
      ],

      '@stylistic/member-delimiter-style': [
        'error',
        {
          multiline: {
            delimiter: 'semi',
            requireLast: true,
          },

          singleline: {
            delimiter: 'comma',
            requireLast: false,
          },

          overrides: {
            interface: {
              singleline: {
                delimiter: 'semi',
                requireLast: false,
              },

              multiline: {
                delimiter: 'semi',
                requireLast: true,
              },
            },

            typeLiteral: {
              singleline: {
                delimiter: 'comma',
                requireLast: false,
              },

              multiline: {
                delimiter: 'comma',
                requireLast: true,
              },
            },
          },
        },
      ],

      '@typescript-eslint/no-floating-promises': [
        'error',
        {
          ignoreVoid: true,
        },
      ],

      /**
       * Enforce that enum members are explicitly defined:
       * const enum Foo { A = 'a' } rather than const enum Foo { A }
       */
      '@typescript-eslint/prefer-enum-initializers': 'error',
      /**
       * Ban non-null assertion operator, e.g.:
       * this.foo!.toLowerCase()
       */
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',

      '@typescript-eslint/naming-convention': [
        'error',
        // Forbids interfaces starting with an I prefix.
        {
          selector: 'interface',
          format: ['PascalCase'],

          custom: {
            regex: '^I[A-Z]',
            match: false,
          },
        },
        {
          selector: [
            'function',
            'accessor',
            'method',
            'property',
            'parameterProperty',
          ],
          format: ['camelCase'],
        },
        {
          selector: 'variable',

          filter: {
            // Ignore localization variables.
            regex: '^(UIStrings|str_)$',
            match: false,
          },

          format: ['camelCase'],
        },
        {
          // We are using camelCase, PascalCase and UPPER_CASE for top-level constants, allow the for now.
          selector: 'variable',
          modifiers: ['const'],
          filter: {
            // Ignore localization variables.
            regex: '^(UIStrings|str_)$',
            match: false,
          },

          format: ['camelCase', 'UPPER_CASE', 'PascalCase'],
        },
        {
          selector: 'classProperty',
          modifiers: ['static', 'readonly'],
          format: ['UPPER_CASE', 'camelCase'],
        },
        {
          selector: 'enumMember',
          format: ['UPPER_CASE'],
        },
        {
          selector: ['typeLike'],
          format: ['PascalCase'],
        },
        {
          selector: 'parameter',
          format: ['camelCase'],
          leadingUnderscore: 'allow',
        },
        {
          // Public methods are currently in transition and may still have leading underscores.
          selector: 'method',
          modifiers: ['public'],
          format: ['camelCase'],
          leadingUnderscore: 'allow',
        },
        {
          selector: 'property',
          modifiers: ['public'],
          format: ['camelCase'],
          leadingUnderscore: 'allow',
        },
        {
          // Object literals may be constructed as arguments to external libraries which follow different styles.
          selector: ['objectLiteralMethod', 'objectLiteralProperty'],
          modifiers: ['public'],
          format: null,
        },
        {
          // Ignore type properties that require quotes
          selector: 'typeProperty',
          format: null,
          modifiers: ['requiresQuotes'],
        },
      ],

      '@typescript-eslint/consistent-type-definitions': ['error', 'interface'],

      // Disable eslint base rule
      'no-throw-literal': 'off',
      '@typescript-eslint/only-throw-error': 'error',

      // Disabled this rule while investigating why it creates
      // certain TypeScript compilation errors after fixes
      '@typescript-eslint/no-unnecessary-type-assertion': 'off',

      '@typescript-eslint/consistent-generic-constructors': 'off',

      // This is more performant
      // And should provide better stack trace when debugging
      // see https://v8.dev/blog/fast-async.
      '@typescript-eslint/return-await': ['error', 'always'],

      '@typescript-eslint/ban-ts-comment': [
        'error',
        {
          // Change after we add some placeholder for old errors
          minimumDescriptionLength: 0,
          'ts-check': false,
          'ts-expect-error': 'allow-with-description',
          'ts-ignore': true,
          'ts-nocheck': true,
        },
      ],

      // Broke in 8.58.0, waiting for a fix
      // https://github.com/typescript-eslint/typescript-eslint/issues/12204
      '@typescript-eslint/prefer-optional-chain': 'off',

      '@typescript-eslint/no-unsafe-function-type': 'error',

      '@typescript-eslint/no-empty-object-type': [
        'error',
        {
          allowInterfaces: 'with-single-extends',
        },
      ],

      'no-array-constructor': 'off',
      '@typescript-eslint/no-array-constructor': 'error',

      '@typescript-eslint/consistent-indexed-object-style': 'error',

      'no-useless-constructor': 'off',
      '@typescript-eslint/no-useless-constructor': 'error',

      '@devtools/no-underscored-properties': 'error',
      '@devtools/inline-type-imports': 'error',

      '@devtools/enforce-default-import-name': [
        'error',
        {
          // Enforce that any import of models/trace/trace.js names the import Trace.
          modulePath: join(
              import.meta.dirname,
              'front_end',
              'models',
              'trace',
              'trace.js',
              ),
          importName: 'Trace',
        },
      ],

      '@devtools/validate-timing-types': 'error',

      // Disallow redundant (and potentially conflicting) type information
      // within JSDoc comments.
      'jsdoc/no-types': 'error',
      'jsdoc/require-returns-description': 'error',
    },
  },
  {
    name: 'Scripts files',
    files: ['scripts/**/*'],
    rules: {
      'no-console': 'off',
      '@devtools/es-modules-import': 'off',
      'no-restricted-syntax': 'off',
    },
  },
  {
    name: 'Front-end files',
    files: ['front_end/**/*'],
    rules: {
      // L10n rules are only relevant in 'front_end'.
      '@devtools/l10n-filename-matches': [
        'error',
        {
          rootFrontendDirectory: join(import.meta.dirname, 'front_end'),
        },
      ],
      '@devtools/l10n-i18nString-call-only-with-uistrings': 'error',
      '@devtools/l10n-no-i18nString-calls-module-instantiation': 'error',
      '@devtools/l10n-no-uistrings-export': 'error',
      '@devtools/l10n-no-unused-message': 'error',
      '@devtools/l10n-uistrings-sentence-punctuation': 'error',
      '@devtools/l10n-uistrings-text-style': 'error',
    },
  },
  {
    name: 'Front-end TypeScript files',
    files: ['front_end/**/*.ts'],
    rules: {
      '@typescript-eslint/explicit-function-return-type': [
        'error',
        {
          allowExpressions: true,
          allowConciseArrowFunctionExpressionsStartingWithVoid: true,
          allowIIFEs: true,
        },
      ],
      '@devtools/no-imperative-dom-api': 'error',
      '@devtools/no-lit-render-outside-of-view': 'error',
      '@devtools/no-empty-view-output': 'error',
      '@devtools/no-widget-constructor-classes': 'error',
      '@devtools/no-importing-images-from-src': 'error',
      '@devtools/enforce-custom-event-names': 'error',
      '@devtools/set-data-type-reference': 'error',
      '@devtools/no-bound-component-methods': 'error',
      '@devtools/no-adopted-style-sheets': 'error',
      '@devtools/no-customized-builtin-elements': 'error',
      '@devtools/no-deprecated-component-usages': 'error',
      '@devtools/no-self-closing-custom-element-tagnames': 'error',
      '@devtools/no-a-tags-in-lit': 'error',
      '@devtools/check-css-import': 'error',
      '@devtools/enforce-optional-properties-last': 'error',
      '@devtools/check-enumerated-histograms': 'error',
      '@devtools/require-super-calls-in-overridden-methods': [
        'error',
        {
          methodNames: ['wasShown', 'willHide'],
        },
      ],
      '@devtools/static-custom-event-names': 'error',
      '@devtools/lit-no-attribute-quotes': 'error',
      '@devtools/lit-no-non-latin1': 'error',
      '@devtools/no-boolean-input-checked-attr': 'error',
      '@devtools/lit-template-result-or-nothing': 'error',
      '@devtools/no-raw-checkbox-input': 'error',
      '@devtools/jslog-context-list': 'error',
      '@devtools/es-modules-import': 'error',
      '@devtools/html-tagged-template': 'error',
      '@devtools/enforce-ui-kit-named-import': 'error',
      '@devtools/enforce-custom-element-definitions-location': [
        'error',
        {
          rootFrontendDirectory: join(import.meta.dirname, 'front_end'),
        },
      ],
      '@devtools/enforce-ui-strings-as-const': 'error',
      '@devtools/no-new-lit-element-components': 'error',
      '@devtools/enforce-custom-element-prefix': 'error',

      // Lit recommended
      'lit/attribute-value-entities': 'error',
      'lit/binding-positions': 'error',
      'lit/no-duplicate-template-bindings': 'error',
      'lit/no-invalid-html': 'error',
      // TODO: enable this once we figure ot the custom directive
      // 'lit/no-legacy-template-syntax': 'error',
      'lit/no-property-change-update': 'error',

      // Lit DevTools preferred
      'lit/prefer-nothing': 'error',
      'lit/value-after-constraints': 'error',
      'lit/quoted-expressions': ['error', 'never'],
    },
  },
  {
    name: 'Front-end core and models files',
    files: ['front_end/core/**/*.ts', 'front_end/models/**/*.ts'],
    rules: {
      '@devtools/no-instance-of-migrated-singletons': 'error',
      // Foundation modules (core/ and models/) must never depend on the UI
      // layers. See .agents/rules/models-and-core/core-gn-build-and-module-layering.md.
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/ui/**', '**/panels/**'],
              message:
                  'Foundation modules (front_end/core/ and front_end/models/) must not import from front_end/ui/ or front_end/panels/.',
            },
          ],
        },
      ],
    },
  },
  {
    name: 'Front-end core and models runtime neutrality',
    // Foundation modules also run in Node.js and workers (trace analysis, MCP
    // servers), where `window`, `document` and `navigator.userAgent` do not exist.
    // See .agents/rules/models-and-core/core-runtime-neutrality-and-platform-utils.md.
    files: ['front_end/core/**/*.ts', 'front_end/models/**/*.ts'],
    ignores: [
      'front_end/**/*.test.ts',
      // API tests evaluate code in the inspected page.
      'front_end/**/*.test.api.ts',
      // Browser-specific host implementations and runtime detection.
      'front_end/core/platform/HostRuntime.ts',
      'front_end/core/platform/browser/**',
      'front_end/core/host/InspectorFrontendHostStub.ts',
      // Code that is serialized into, or runs inside, a page or extension frame.
      'front_end/core/sdk/PageFunctions.ts',
      'front_end/models/extensions/ExtensionAPI.ts',
      'front_end/models/live-metrics/web-vitals-injected/**',
      // Browser-only code that BUILD.gn isolates in its own DOM-typed ts_library
      // (outside the foundation module and its Node.js type check).
      'front_end/core/sdk/RehydratingConnection.ts',
      'front_end/models/ai-utils/BuiltInAi.ts',
      'front_end/models/ai_assistance/DOMHelpers.ts',
    ],
    rules: {
      'no-restricted-globals': [
        'error',
        {
          name: 'window',
          message: 'Foundation modules must be runtime neutral. Use `globalThis` or `Platform.HostRuntime` instead.',
        },
        {
          name: 'document',
          message:
              'Foundation modules must be runtime neutral. Move DOM access to front_end/ui/ or front_end/panels/, or use `Platform.HostRuntime`.',
        },
      ],
      'no-restricted-properties': [
        'error',
        {
          object: 'navigator',
          property: 'userAgent',
          message: 'Use `Platform.HostRuntime.HOST_RUNTIME.getUserAgent()` instead.',
        },
      ],
    },
  },
  {
    name: 'Front-end meta files',
    files: ['front_end/**/*-meta.ts'],
    rules: {
      '@typescript-eslint/naming-convention': [
        'error',
        {
          selector: 'parameter',
          format: ['camelCase', 'PascalCase'],
          leadingUnderscore: 'allow',
        },
      ],
    },
  },
  {
    name: 'Front-end docs files',
    files: ['front_end/**/*.docs.ts'],
    rules: {
      'no-console': 'off',
    },
  },
  {
    name: 'TypeScript test files',
    files: [
      '*.test.ts',
      '*.test.api.ts',
      '*.docs.ts',
      // This makes the specificity greater than the front-end ts files
      'front_end/**/*.test.ts',
      'front_end/**/*.test.api.ts',
      'front_end/**/*.docs.ts',
      'test/**/*.ts',
      '**/testing/*.ts',
      'scripts/build/tests/**/*.ts',
      'scripts/eslint_rules/tests/**/*',
      'scripts/gn_deps_verifier/tests/**/*',
      'scripts/verify_cl/tests/**/*',
      'extensions/cxx_debugging/e2e/**/*.ts',
      'extensions/cxx_debugging/tests/**/*.ts',
    ],

    rules: {
      // errors on {describe, it}.only
      'mocha/no-exclusive-tests': 'error',

      'mocha/no-async-describe': 'error',
      'mocha/no-global-tests': 'error',
      'mocha/no-nested-tests': 'error',

      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/explicit-function-return-type': 'off',

      '@typescript-eslint/only-throw-error': [
        'error',
        {
          allow: [
            {
              // Chai AssertionError does not extend Error
              from: 'package',
              package: 'chai',
              name: ['AssertionError'],
            },
          ],
        },
      ],

      '@devtools/check-test-definitions': 'error',
      '@devtools/prefer-chai-assert': 'error',
      '@devtools/no-assert-strict-equal-for-arrays-and-objects': 'error',
      '@devtools/no-assert-deep-strict-equal': 'error',
      '@devtools/no-assert-equal': 'error',
      '@devtools/no-assert-equal-boolean-null-undefined': 'error',
      '@devtools/no-capture-screenshot': 'error',
      '@devtools/no-imperative-dom-api': 'off',
      '@devtools/no-lit-render-outside-of-view': 'off',
      '@devtools/prefer-assert-instance-of': 'error',
      '@devtools/prefer-assert-is-ok': 'error',
      '@devtools/prefer-assert-length-of': 'error',
      '@devtools/prefer-assert-strict-equal': 'error',
      '@devtools/no-assert-isnotnull-on-undefined': 'error',
      '@devtools/prefer-sinon-assert': 'error',
      '@devtools/prefer-url-string': 'error',
      '@devtools/trace-engine-test-timeouts': 'error',
      '@devtools/no-document-body-mutation': 'error',
      '@devtools/no-manual-sinon-restore': 'error',
      // Don't update the KnownContext with test data.
      '@devtools/jslog-context-list': 'off',
      '@devtools/enforce-custom-element-definitions-location': 'off',
      '@devtools/enforce-custom-element-prefix': 'off',
    },

    settings: {
      'mocha/additionalCustomNames': [
        {
          name: 'describeWithEnvironment',
          type: 'suite',
          interfaces: ['BDD', 'TDD'],
        },
        {
          name: 'describeWithLocale',
          type: 'suite',
          interfaces: ['BDD', 'TDD'],
        },
        {
          name: 'describeWithMockConnection',
          type: 'suite',
          interfaces: ['BDD', 'TDD'],
        },
      ],
    },
  },
  {
    name: 'JavaScript script test files',
    // The 'TypeScript test files' rules need type information, so JS tests
    // only get the mocha rules. Missing mocha imports fail at runtime (see
    // test/scripts/run_mocha.ts).
    files: ['scripts/build/tests/**/*.js'],
    rules: {
      'mocha/no-exclusive-tests': 'error',
      'mocha/no-async-describe': 'error',
      'mocha/no-global-tests': 'error',
      'mocha/no-nested-tests': 'error',
    },
  },
  {
    name: 'API test files',
    files: ['**/*.test.api.ts'],
    rules: {
      '@devtools/no-api-test-unit-helpers': 'error',
      '@devtools/no-document-body-mutation': 'off',
    },
  },
  {
    name: 'describeWithEnvironment in unit tests',
    files: ['front_end/**/*.test.ts'],
    ignores: [
      // Burndown list of unit tests that still use describeWithEnvironment. Do
      // NOT add files to this list; new tests must use describe() with a
      // TestUniverse and granular setup hooks (see
      // .agents/rules/tests/test-modular-hooks-and-test-universe.md).
      'front_end/core/sdk/RehydratingConnection.test.ts',
      'front_end/entrypoints/inspector_main/InspectorMain.test.ts',
      'front_end/entrypoints/inspector_main/OutermostTargetSelector.test.ts',
      'front_end/entrypoints/inspector_main/RenderingOptions.test.ts',
      'front_end/entrypoints/main/ExecutionContextSelector.test.ts',
      'front_end/entrypoints/main/MainImpl.test.ts',
      'front_end/entrypoints/node_app/app/NodeMain.test.ts',
      'front_end/entrypoints/wasmparser_worker/wasmparser_worker.test.ts',
      'front_end/panels/accessibility/ARIAAttributesView.test.ts',
      'front_end/panels/accessibility/AccessibilityAnnouncementRecordingListView.test.ts',
      'front_end/panels/accessibility/AccessibilityAnnouncementRecordingView.test.ts',
      'front_end/panels/accessibility/AccessibilitySidebarView.test.ts',
      'front_end/panels/ai_assistance/AiAssistancePanel.test.ts',
      'front_end/panels/ai_assistance/components/AIv2MarkdownRenderer.test.ts',
      'front_end/panels/ai_assistance/components/AccessibilityAgentMarkdownRenderer.test.ts',
      'front_end/panels/ai_assistance/components/ChatInput.test.ts',
      'front_end/panels/ai_assistance/components/ChatMessage.test.ts',
      'front_end/panels/ai_assistance/components/ChatView.test.ts',
      'front_end/panels/ai_assistance/components/DisabledWidget.test.ts',
      'front_end/panels/ai_assistance/components/ExportForAgentsDialog.test.ts',
      'front_end/panels/ai_assistance/components/MarkdownRendererWithCodeBlock.test.ts',
      'front_end/panels/ai_assistance/components/PermissionPrompt.test.ts',
      'front_end/panels/ai_assistance/components/RelevantDataDisclaimer.test.ts',
      'front_end/panels/ai_assistance/components/WalkthroughView.test.ts',
      'front_end/panels/animation/AnimationTimeline.test.ts',
      'front_end/panels/application/AppManifestView.test.ts',
      'front_end/panels/application/ApplicationPanelSidebar.test.ts',
      'front_end/panels/application/BackgroundServiceView.test.ts',
      'front_end/panels/application/CrashReportContextView.test.ts',
      'front_end/panels/application/DeviceBoundSessionsModel.test.ts',
      'front_end/panels/application/DeviceBoundSessionsTreeElement.test.ts',
      'front_end/panels/application/DeviceBoundSessionsView.test.ts',
      'front_end/panels/application/ExtensionStorageItemsView.test.ts',
      'front_end/panels/application/ExtensionStorageModel.test.ts',
      'front_end/panels/application/FrameDetailsView.test.ts',
      'front_end/panels/application/IndexedDBModel.test.ts',
      'front_end/panels/application/IndexedDBViews.test.ts',
      'front_end/panels/application/OpenedWindowDetailsView.test.ts',
      'front_end/panels/application/PreloadingTreeElement.test.ts',
      'front_end/panels/application/PrivateVerificationTokensView.test.ts',
      'front_end/panels/application/ReportingApiTreeElement.test.ts',
      'front_end/panels/application/ReportingApiView.test.ts',
      'front_end/panels/application/ServiceWorkerCacheViews.test.ts',
      'front_end/panels/application/ServiceWorkersView.test.ts',
      'front_end/panels/application/StorageBucketsTreeElement.test.ts',
      'front_end/panels/application/StorageView.test.ts',
      'front_end/panels/application/SubAppsView.test.ts',
      'front_end/panels/application/components/AdsView.test.ts',
      'front_end/panels/application/components/BackForwardCacheView.test.ts',
      'front_end/panels/application/components/BounceTrackingMitigationsView.test.ts',
      'front_end/panels/application/components/CrashReportContextGrid.test.ts',
      'front_end/panels/application/components/ProtocolHandlersView.test.ts',
      'front_end/panels/application/components/ReportsGrid.test.ts',
      'front_end/panels/application/components/TrustTokensView.test.ts',
      'front_end/panels/application/preloading/PreloadingView.test.ts',
      'front_end/panels/application/preloading/components/MismatchedPreloadingGrid.test.ts',
      'front_end/panels/application/preloading/components/PreloadingDetailsReportView.test.ts',
      'front_end/panels/application/preloading/components/PreloadingDisabledInfobar.test.ts',
      'front_end/panels/application/preloading/components/PreloadingGrid.test.ts',
      'front_end/panels/application/preloading/components/RuleSetDetailsView.test.ts',
      'front_end/panels/application/preloading/components/RuleSetGrid.test.ts',
      'front_end/panels/application/preloading/components/UsedPreloadingView.test.ts',
      'front_end/panels/autofill/AutofillView.test.ts',
      'front_end/panels/browser_debugger/CategorizedBreakpointsSidebarPane.test.ts',
      'front_end/panels/browser_debugger/ObjectEventListenersSidebarPane.test.ts',
      'front_end/panels/browser_debugger/browser_debugger.test.ts',
      'front_end/panels/changes/ChangesSidebar.test.ts',
      'front_end/panels/changes/CombinedDiffView.test.ts',
      'front_end/panels/changes/changes.test.ts',
      'front_end/panels/comments/CommentsPane.test.ts',
      'front_end/panels/common/AiCodeCompletionSummaryToolbar.test.ts',
      'front_end/panels/common/BadgeNotification.test.ts',
      'front_end/panels/common/CommentThreadWidget.test.ts',
      'front_end/panels/common/CommentsOverlayWidget.test.ts',
      'front_end/panels/common/CommentsStatusBarPill.test.ts',
      'front_end/panels/common/DOMLinkifier.test.ts',
      'front_end/panels/common/ExtensionPanel.test.ts',
      'front_end/panels/common/ExtensionServer.test.ts',
      'front_end/panels/common/GdpSignUpDialog.test.ts',
      'front_end/panels/console/ConsoleContextSelector.test.ts',
      'front_end/panels/console/ConsoleInsightTeaser.test.ts',
      'front_end/panels/console/ConsolePinPane.test.ts',
      'front_end/panels/console/ConsolePrompt.test.ts',
      'front_end/panels/console/ConsoleView.test.ts',
      'front_end/panels/console/ConsoleViewMessage.test.ts',
      'front_end/panels/console_counters/console_counters.test.ts',
      'front_end/panels/coverage/CoverageListView.test.ts',
      'front_end/panels/coverage/CoverageView.test.ts',
      'front_end/panels/css_overview/CSSOverviewPanel.test.ts',
      'front_end/panels/developer_resources/DeveloperResourcesView.test.ts',
      'front_end/panels/developer_resources/developer_resources.test.ts',
      'front_end/panels/elements/AccessibilityTreeView.test.ts',
      'front_end/panels/elements/AdoptedStyleSheetTreeElement.test.ts',
      'front_end/panels/elements/CSSRuleValidator.test.ts',
      'front_end/panels/elements/CSSValueTraceView.test.ts',
      'front_end/panels/elements/ClassesPaneWidget.test.ts',
      'front_end/panels/elements/ColorSwatchPopoverIcon.test.ts',
      'front_end/panels/elements/ComputedStyleWidget.test.ts',
      'front_end/panels/elements/DOMPath.test.ts',
      'front_end/panels/elements/DOMTreeContextMenu.test.ts',
      'front_end/panels/elements/DOMTreeElementWidget.test.ts',
      'front_end/panels/elements/DOMTreeWidget.test.ts',
      'front_end/panels/elements/ElementStatePaneWidget.test.ts',
      'front_end/panels/elements/ElementsPanel.test.ts',
      'front_end/panels/elements/EventListenersWidget.test.ts',
      'front_end/panels/elements/ImagePreviewPopover.test.ts',
      'front_end/panels/elements/InspectElementModeController.test.ts',
      'front_end/panels/elements/LayersWidget.test.ts',
      'front_end/panels/elements/LayoutPane.test.ts',
      'front_end/panels/elements/MetricsSidebarPane.test.ts',
      'front_end/panels/elements/PlatformFontsWidget.test.ts',
      'front_end/panels/elements/PropertiesWidget.test.ts',
      'front_end/panels/elements/PropertyRenderer.test.ts',
      'front_end/panels/elements/StandaloneStylesContainer.test.ts',
      'front_end/panels/elements/StylePropertiesSection.test.ts',
      'front_end/panels/elements/StylePropertyHighlighter.test.ts',
      'front_end/panels/elements/StylePropertyTreeElement.test.ts',
      'front_end/panels/elements/StylePropertyUtils.test.ts',
      'front_end/panels/elements/StylesAiCodeCompletionProvider.test.ts',
      'front_end/panels/elements/StylesSidebarPane.test.ts',
      'front_end/panels/elements/components/CSSHintDetailsView.test.ts',
      'front_end/panels/elements/components/CSSPropertyDocsView.test.ts',
      'front_end/panels/elements/components/CSSVariableValueView.test.ts',
      'front_end/panels/emulation/AdvancedApp.test.ts',
      'front_end/panels/emulation/DeviceModeToolbar.test.ts',
      'front_end/panels/emulation/DeviceModeView.test.ts',
      'front_end/panels/emulation/MediaQueryInspector.test.ts',
      'front_end/panels/event_listeners/EventListenersView.test.ts',
      'front_end/panels/explain/components/ConsoleInsight.test.ts',
      'front_end/panels/issues/AffectedDescendantsWithinSelectElementView.test.ts',
      'front_end/panels/issues/AffectedLazyLoadImagesView.test.ts',
      'front_end/panels/issues/AffectedMetadataAllowedSitesView.test.ts',
      'front_end/panels/issues/AffectedResourcesView.test.ts',
      'front_end/panels/issues/AffectedSelectivePermissionsInterventionView.test.ts',
      'front_end/panels/issues/IssueView.test.ts',
      'front_end/panels/layer_viewer/LayerTreeOutline.test.ts',
      'front_end/panels/layer_viewer/layer_viewer.test.ts',
      'front_end/panels/layers/LayersPanel.test.ts',
      'front_end/panels/lighthouse/LighthouseController.test.ts',
      'front_end/panels/lighthouse/LighthousePanel.test.ts',
      'front_end/panels/lighthouse/LighthouseProtocolService.test.ts',
      'front_end/panels/lighthouse/LighthouseReportRenderer.test.ts',
      'front_end/panels/lighthouse/LighthouseStartView.test.ts',
      'front_end/panels/lighthouse/LighthouseStatusView.test.ts',
      'front_end/panels/lighthouse/LighthouseTimespanView.test.ts',
      'front_end/panels/lighthouse/RadioSetting.test.ts',
      'front_end/panels/linear_memory_inspector/LinearMemoryInspectorController.test.ts',
      'front_end/panels/linear_memory_inspector/LinearMemoryInspectorPane.test.ts',
      'front_end/panels/linear_memory_inspector/components/ValueInterpreterSettings.test.ts',
      'front_end/panels/media/EventDisplayTable.test.ts',
      'front_end/panels/media/MainView.test.ts',
      'front_end/panels/media/PlayerListView.test.ts',
      'front_end/panels/media/PlayerMessagesView.test.ts',
      'front_end/panels/media/PlayerPropertiesView.test.ts',
      'front_end/panels/mobile_throttling/CPUThrottlingSelector.test.ts',
      'front_end/panels/mobile_throttling/NetworkThrottlingSelector.test.ts',
      'front_end/panels/mobile_throttling/ThrottlingManager.test.ts',
      'front_end/panels/network/BinaryResourceView.test.ts',
      'front_end/panels/network/FetchHeaderCommenting.test.ts',
      'front_end/panels/network/LinkPreloadGenerator.test.ts',
      'front_end/panels/network/NetworkConfigView.test.ts',
      'front_end/panels/network/NetworkDataGridNode.test.ts',
      'front_end/panels/network/NetworkItemView.test.ts',
      'front_end/panels/network/NetworkLogView.test.ts',
      'front_end/panels/network/NetworkOverview.test.ts',
      'front_end/panels/network/NetworkPanel.test.ts',
      'front_end/panels/network/NetworkWaterfallColumn.test.ts',
      'front_end/panels/network/RequestConditionsDrawer.test.ts',
      'front_end/panels/network/RequestCookiesView.test.ts',
      'front_end/panels/network/RequestDeviceBoundSessionsView.test.ts',
      'front_end/panels/network/RequestHeadersView.test.ts',
      'front_end/panels/network/RequestInitiatorView.test.ts',
      'front_end/panels/network/RequestPayloadView.test.ts',
      'front_end/panels/network/RequestResponseView.test.ts',
      'front_end/panels/network/ResourceDirectSocketChunkView.test.ts',
      'front_end/panels/network/ResourceWebSocketFrameView.test.ts',
      'front_end/panels/network/ShowMoreDetailsWidget.test.ts',
      'front_end/panels/network/components/DirectSocketConnectionView.test.ts',
      'front_end/panels/network/components/HeaderSectionRow.test.ts',
      'front_end/panels/network/components/RequestHeaderSection.test.ts',
      'front_end/panels/network/components/ResponseHeaderSection.test.ts',
      'front_end/panels/performance_monitor/PerformanceMonitor.test.ts',
      'front_end/panels/profiler/HeapDetachedElementsView.test.ts',
      'front_end/panels/profiler/HeapProfileView.test.ts',
      'front_end/panels/profiler/HeapSnapshotView.test.ts',
      'front_end/panels/profiler/HeapTimelineOverview.test.ts',
      'front_end/panels/profiler/ProfileFlameChartDataProvider.test.ts',
      'front_end/panels/profiler/ProfileSidebarTreeElement.test.ts',
      'front_end/panels/protocol_monitor/JSONEditor.test.ts',
      'front_end/panels/recorder/CreateRecordingView.test.ts',
      'front_end/panels/recorder/RecorderPanel.test.ts',
      'front_end/panels/recorder/RecordingListView.test.ts',
      'front_end/panels/recorder/RecordingView.test.ts',
      'front_end/panels/recorder/ReplaySection.test.ts',
      'front_end/panels/recorder/StepView.test.ts',
      'front_end/panels/recorder/models/RecorderSettings.test.ts',
      'front_end/panels/recorder/models/recording-storage.test.ts',
      'front_end/panels/recorder/models/screenshot-storage.test.ts',
      'front_end/panels/screencast/ScreencastApp.test.ts',
      'front_end/panels/search/SearchView.test.ts',
      'front_end/panels/security/SecurityPanel.test.ts',
      'front_end/panels/security/SecurityPanelSidebar.test.ts',
      'front_end/panels/sensors/LocationsSettingsTab.test.ts',
      'front_end/panels/sensors/SensorsView.test.ts',
      'front_end/panels/settings/AISettingsTab.test.ts',
      'front_end/panels/settings/BackendLinkingSettingsTab.test.ts',
      'front_end/panels/settings/EditFileSystemView.test.ts',
      'front_end/panels/settings/FrameworkIgnoreListSettingsTab.test.ts',
      'front_end/panels/settings/SettingsScreen.test.ts',
      'front_end/panels/settings/WorkspaceSettingsTab.test.ts',
      'front_end/panels/settings/components/SyncSection.test.ts',
      'front_end/panels/settings/emulation/DevicesSettingsTab.test.ts',
      'front_end/panels/snippets/ScriptSnippetFileSystem.test.ts',
      'front_end/panels/sources/AiCodeCompletionPlugin.test.ts',
      'front_end/panels/sources/BreakpointEditDialog.test.ts',
      'front_end/panels/sources/BreakpointsView.test.ts',
      'front_end/panels/sources/CSSPlugin.test.ts',
      'front_end/panels/sources/CallStackSidebarPane.test.ts',
      'front_end/panels/sources/CoveragePlugin.test.ts',
      'front_end/panels/sources/DebuggerPausedMessage.test.ts',
      'front_end/panels/sources/DebuggerPlugin.test.ts',
      'front_end/panels/sources/FilteredUISourceCodeListProvider.test.ts',
      'front_end/panels/sources/NavigatorView.test.ts',
      'front_end/panels/sources/SnippetsPlugin.test.ts',
      'front_end/panels/sources/SourcesPanel.test.ts',
      'front_end/panels/sources/SourcesSearchScope.test.ts',
      'front_end/panels/sources/SourcesView.test.ts',
      'front_end/panels/sources/TabbedEditorContainer.test.ts',
      'front_end/panels/sources/ThreadsSidebarPane.test.ts',
      'front_end/panels/sources/WatchExpressionsSidebarPane.test.ts',
      'front_end/panels/timeline/AnnotationHelpers.test.ts',
      'front_end/panels/timeline/CountersGraph.test.ts',
      'front_end/panels/timeline/EventsTimelineTreeView.test.ts',
      'front_end/panels/timeline/ModificationsManager.test.ts',
      'front_end/panels/timeline/RecordingMetadata.test.ts',
      'front_end/panels/timeline/TimelineController.test.ts',
      'front_end/panels/timeline/TimelineFlameChartDataProvider.test.ts',
      'front_end/panels/timeline/TimelineFlameChartNetworkDataProvider.test.ts',
      'front_end/panels/timeline/TimelineHistoryManager.test.ts',
      'front_end/panels/timeline/TimelineInvariants.test.ts',
      'front_end/panels/timeline/TimelineLandingPage.test.ts',
      'front_end/panels/timeline/TimelineLoader.test.ts',
      'front_end/panels/timeline/TimelineMiniMap.test.ts',
      'front_end/panels/timeline/TimelinePaintProfilerView.test.ts',
      'front_end/panels/timeline/TimelineUIUtils.test.ts',
      'front_end/panels/timeline/TraceSnapshotSerializer.test.ts',
      'front_end/panels/timeline/TrackConfigBanner.test.ts',
      'front_end/panels/timeline/components/BreadcrumbsUI.test.ts',
      'front_end/panels/timeline/components/CWVMetrics.test.ts',
      'front_end/panels/timeline/components/FieldSettingsDialog.test.ts',
      'front_end/panels/timeline/components/IgnoreListSetting.test.ts',
      'front_end/panels/timeline/components/InteractionBreakdown.test.ts',
      'front_end/panels/timeline/components/Invalidations.test.ts',
      'front_end/panels/timeline/components/LayoutShiftDetails.test.ts',
      'front_end/panels/timeline/components/MetricCard.test.ts',
      'front_end/panels/timeline/components/NetworkRequestDetails.test.ts',
      'front_end/panels/timeline/components/NetworkRequestTooltip.test.ts',
      'front_end/panels/timeline/components/NetworkTrackWidget.test.ts',
      'front_end/panels/timeline/components/OriginMap.test.ts',
      'front_end/panels/timeline/components/RelatedInsightChips.test.ts',
      'front_end/panels/timeline/components/Sidebar.test.ts',
      'front_end/panels/timeline/components/SidebarAnnotationsTab.test.ts',
      'front_end/panels/timeline/components/SidebarInsightsTab.test.ts',
      'front_end/panels/timeline/components/SidebarSingleInsightSet.test.ts',
      'front_end/panels/timeline/components/TimelineRangeSummaryView.test.ts',
      'front_end/panels/timeline/components/TimelineSummary.test.ts',
      'front_end/panels/timeline/components/insights/BaseInsightComponent.test.ts',
      'front_end/panels/timeline/components/insights/CLSCulprits.test.ts',
      'front_end/panels/timeline/components/insights/INPBreakdown.test.ts',
      'front_end/panels/timeline/components/insights/NetworkDependencyTree.test.ts',
      'front_end/panels/timeline/components/insights/NodeLink.test.ts',
      'front_end/panels/timeline/overlays/OverlaysImpl.test.ts',
      'front_end/panels/timeline/overlays/components/TimespanBreakdownOverlay.test.ts',
      'front_end/panels/timeline/track_appenders/AnimationsTrackAppender.test.ts',
      'front_end/panels/timeline/track_appenders/AppenderUtils.test.ts',
      'front_end/panels/timeline/track_appenders/CompatibilityTracksAppender.test.ts',
      'front_end/panels/timeline/track_appenders/ExtensionTrackAppender.test.ts',
      'front_end/panels/timeline/track_appenders/GPUTrackAppender.test.ts',
      'front_end/panels/timeline/track_appenders/InteractionsTrackAppender.test.ts',
      'front_end/panels/timeline/track_appenders/LayoutShiftsTrackAppender.test.ts',
      'front_end/panels/timeline/track_appenders/NetworkTrackAppender.test.ts',
      'front_end/panels/timeline/track_appenders/ThreadAppender.test.ts',
      'front_end/panels/timeline/track_appenders/TimingsTrackAppender.test.ts',
      'front_end/panels/timeline/utils/EntryNodes.test.ts',
      'front_end/panels/timeline/utils/Treemap.test.ts',
      'front_end/panels/utils/utils.test.ts',
      'front_end/panels/web_audio/WebAudioModel.test.ts',
      'front_end/panels/web_audio/WebAudioView.test.ts',
      'front_end/panels/web_audio/web_audio.test.ts',
      'front_end/panels/webauthn/WebauthnPane.test.ts',
      'front_end/panels/whats_new/ReleaseNoteView.test.ts',
      'front_end/services/tracing/FreshRecording.test.ts',
      'front_end/services/tracing/TracingManager.test.ts',
      'front_end/ui/comments/CommentAnchorResolver.test.ts',
      'front_end/ui/comments/CommentOverlayManager.test.ts',
      'front_end/ui/components/dialogs/ButtonDialog.test.ts',
      'front_end/ui/components/dialogs/TypeToAllowDialog.test.ts',
      'front_end/ui/components/markdown_view/CodeBlock.test.ts',
      'front_end/ui/components/markdown_view/MarkdownPlaceholderLitRenderer.test.ts',
      'front_end/ui/components/text_editor/AiCodeCompletionDisclaimer.test.ts',
      'front_end/ui/components/text_editor/AiCodeCompletionProvider.test.ts',
      'front_end/ui/components/text_editor/AiCodeCompletionTeaser.test.ts',
      'front_end/ui/components/text_editor/AiCodeGenerationProvider.test.ts',
      'front_end/ui/components/text_editor/AiCodeGenerationTeaser.test.ts',
      'front_end/ui/components/text_editor/AutocompleteHistory.test.ts',
      'front_end/ui/components/text_editor/TextEditor.test.ts',
      'front_end/ui/components/text_editor/TextEditorHistory.test.ts',
      'front_end/ui/helpers/OpenInNewTab.test.ts',
      'front_end/ui/legacy/ARIAUtils.test.ts',
      'front_end/ui/legacy/ContextMenu.test.ts',
      'front_end/ui/legacy/Dialog.test.ts',
      'front_end/ui/legacy/EmptyWidget.test.ts',
      'front_end/ui/legacy/FilterBar.test.ts',
      'front_end/ui/legacy/Infobar.test.ts',
      'front_end/ui/legacy/ListControl.test.ts',
      'front_end/ui/legacy/PlusButton.test.ts',
      'front_end/ui/legacy/SearchableView.test.ts',
      'front_end/ui/legacy/SoftContextMenu.test.ts',
      'front_end/ui/legacy/SoftDropDown.test.ts',
      'front_end/ui/legacy/SplitWidget.test.ts',
      'front_end/ui/legacy/StackPane.test.ts',
      'front_end/ui/legacy/StatusBar.test.ts',
      'front_end/ui/legacy/TabbedPane.test.ts',
      'front_end/ui/legacy/Toolbar.test.ts',
      'front_end/ui/legacy/ViewManager.test.ts',
      'front_end/ui/legacy/Widget.test.ts',
      'front_end/ui/legacy/components/color_picker/Spectrum.test.ts',
      'front_end/ui/legacy/components/data_grid/DataGrid.test.ts',
      'front_end/ui/legacy/components/data_grid/DataGridElement.test.ts',
      'front_end/ui/legacy/components/data_grid/ViewportDataGrid.test.ts',
      'front_end/ui/legacy/components/inline_editor/AnimationTimingUI.test.ts',
      'front_end/ui/legacy/components/object_ui/ObjectPopoverHelper.test.ts',
      'front_end/ui/legacy/components/object_ui/ObjectPropertiesSection.test.ts',
      'front_end/ui/legacy/components/object_ui/RemoteObjectPreviewFormatter.test.ts',
      'front_end/ui/legacy/components/perf_ui/ChartViewport.test.ts',
      'front_end/ui/legacy/components/perf_ui/FilmStripView.test.ts',
      'front_end/ui/legacy/components/perf_ui/FlameChart.test.ts',
      'front_end/ui/legacy/components/perf_ui/LineLevelProfile.test.ts',
      'front_end/ui/legacy/components/quick_open/FilteredListWidget.test.ts',
      'front_end/ui/legacy/components/settings_ui/SettingsUI.test.ts',
      'front_end/ui/legacy/components/source_frame/BinaryResourceViewFactory.test.ts',
      'front_end/ui/legacy/components/source_frame/FontView.test.ts',
      'front_end/ui/legacy/components/source_frame/ImageView.test.ts',
      'front_end/ui/legacy/components/source_frame/JSONView.test.ts',
      'front_end/ui/legacy/components/source_frame/ResourceSourceFrame.test.ts',
      'front_end/ui/legacy/components/source_frame/SourceFrame.test.ts',
      'front_end/ui/legacy/components/utils/Linkifier.test.ts',
      'front_end/ui/legacy/theme_support/ThemeSupport.test.ts',
    ],
    rules: {
      '@devtools/no-describe-with-environment': 'error',
    },
  },
  {
    name: 'Deterministic async synchronization in unit tests',
    files: ['front_end/**/*.test.ts'],
    ignores: [
      // Burndown list of unit tests that still wait on wall-clock
      // `new Promise(r => setTimeout(r, ...))` delays. Do NOT add files to this list.
      // Await a deterministic signal instead (see
      // .agents/rules/tests/test-deterministic-async-synchronization.md).
      'front_end/core/common/Mutex.test.ts',
      'front_end/core/host/AidaClient.test.ts',
      'front_end/core/sdk/CPUThrottlingManager.test.ts',
      'front_end/core/sdk/RehydratingConnection.test.ts',
      'front_end/core/sdk/Resource.test.ts',
      'front_end/entrypoints/inspector_main/InspectorMain.test.ts',
      'front_end/foundation/Universe.test.ts',
      'front_end/models/autofill_manager/AutofillManager.test.ts',
      'front_end/models/bindings/ResourceMapping.test.ts',
      'front_end/models/crux-manager/CrUXManager.test.ts',
      'front_end/models/issues_manager/DOMIssuesManager.test.ts',
      'front_end/models/persistence/Automapping.test.ts',
      'front_end/models/stack_trace/StackTraceModel.test.ts',
      'front_end/panels/accessibility/ARIAAttributesView.test.ts',
      'front_end/panels/ai_assistance/AiAssistancePanel.test.ts',
      'front_end/panels/ai_assistance/components/AIv2MarkdownRenderer.test.ts',
      'front_end/panels/ai_assistance/components/AccessibilityAgentMarkdownRenderer.test.ts',
      'front_end/panels/ai_assistance/components/ChatMessage.test.ts',
      'front_end/panels/animation/AnimationTimeline.test.ts',
      'front_end/panels/application/ApplicationPanelSidebar.test.ts',
      'front_end/panels/application/IndexedDBModel.test.ts',
      'front_end/panels/application/IndexedDBViews.test.ts',
      'front_end/panels/application/components/StorageMetadataView.test.ts',
      'front_end/panels/browser_debugger/XHRBreakpointsSidebarPane.test.ts',
      'front_end/panels/common/ExtensionServer.test.ts',
      'front_end/panels/common/GdpSignUpDialog.test.ts',
      'front_end/panels/console/ConsolePinPane.test.ts',
      'front_end/panels/console/ConsolePrompt.test.ts',
      'front_end/panels/console/ConsoleSidebar.test.ts',
      'front_end/panels/console/ConsoleView.test.ts',
      'front_end/panels/elements/AccessibilityTreeView.test.ts',
      'front_end/panels/elements/AdoptedStyleSheetTreeElement.test.ts',
      'front_end/panels/elements/DOMTreeElementWidget.test.ts',
      'front_end/panels/elements/DOMTreeWidget.test.ts',
      'front_end/panels/elements/ElementsPanel.test.ts',
      'front_end/panels/elements/StylePropertiesSection.test.ts',
      'front_end/panels/elements/StylePropertyTreeElement.test.ts',
      'front_end/panels/elements/StylesSidebarPane.test.ts',
      'front_end/panels/emulation/DeviceModeView.test.ts',
      'front_end/panels/lighthouse/LighthouseController.test.ts',
      'front_end/panels/lighthouse/LighthouseProtocolService.test.ts',
      'front_end/panels/media/MainView.test.ts',
      'front_end/panels/mobile_throttling/NetworkThrottlingSelector.test.ts',
      'front_end/panels/mobile_throttling/ThrottlingManager.test.ts',
      'front_end/panels/network/NetworkLogView.test.ts',
      'front_end/panels/network/NetworkPanel.test.ts',
      'front_end/panels/network/RequestInitiatorView.test.ts',
      'front_end/panels/performance_monitor/PerformanceMonitor.test.ts',
      'front_end/panels/recorder/StepEditor.test.ts',
      'front_end/panels/recorder/models/RecorderShortcutHelper.test.ts',
      'front_end/panels/settings/SettingsScreen.test.ts',
      'front_end/panels/sources/BreakpointsView.test.ts',
      'front_end/panels/sources/NavigatorView.test.ts',
      'front_end/panels/timeline/TimelineFlameChartView.test.ts',
      'front_end/panels/timeline/TimelinePanel.test.ts',
      'front_end/testing/MockCDPConnection.test.ts',
      'front_end/ui/legacy/ContextMenu.test.ts',
      'front_end/ui/legacy/InspectorView.test.ts',
      'front_end/ui/legacy/SplitWidget.test.ts',
      'front_end/ui/legacy/StackPane.test.ts',
      'front_end/ui/legacy/TabbedPane.test.ts',
      'front_end/ui/legacy/Treeoutline.test.ts',
      'front_end/ui/legacy/Widget.test.ts',
      'front_end/ui/legacy/components/quick_open/FilteredListWidget.test.ts',
      'front_end/ui/legacy/components/source_frame/SourceFrame.test.ts',
      'front_end/ui/visual_logging/LoggingDriver.test.ts',
      'front_end/ui/visual_logging/LoggingEvents.test.ts',
    ],
    rules: {
      '@devtools/no-settimeout-in-unit-tests': 'error',
    },
  },
  {
    name: 'Imperative data grids',
    files: ['front_end/**/*.ts'],
    ignores: [
      'front_end/ui/legacy/components/data_grid/**',
      // Burndown list of files that still construct or subclass the imperative
      // DataGridImpl / SortableDataGrid / ViewportDataGrid. Do NOT add files to
      // this list; render <devtools-data-grid> instead (see docs/ui_engineering.md).
      'front_end/panels/network/NetworkDataGridNode.test.ts',
      'front_end/panels/network/NetworkLogViewColumns.ts',
      'front_end/panels/network/NetworkWaterfallColumn.test.ts',
      'front_end/panels/profiler/HeapSnapshotDataGrids.ts',
      'front_end/panels/timeline/TimelineTreeView.ts',
    ],
    rules: {
      '@devtools/no-imperative-data-grid': 'error',
    },
  },
  {
    name: 'Use private class members rule',
    files: [
      'front_end/**/*.ts',
    ],
    ignores: [
      'front_end/**/*.test.ts',
      'front_end/**/*.test.api.ts',
      'front_end/**/*.docs.ts',
    ],

    rules: {
      '@devtools/prefer-private-class-members': [
        'error',
        {
          // Explicit burndown list of legacy files that have not yet been
          // migrated to ECMAScript private class members (#method() / #field).
          // Do NOT add files to this list; new code must use `#` private class
          // members instead of TypeScript `private`. Once a listed file has no
          // violations left, the rule reports `staleBurndownEntry` so it must
          // be removed from this list.
          burndown: [
            'front_end/core/common/Revealer.ts',
            'front_end/core/common/Settings.ts',
            'front_end/core/platform/MapUtilities.ts',
            'front_end/core/protocol_client/InspectorBackend.ts',
            'front_end/core/sdk/CSSMatchedStyles.ts',
            'front_end/core/sdk/CSSPropertyParserMatchers.ts',
            'front_end/core/sdk/ChildTargetManager.ts',
            'front_end/core/sdk/DOMDebuggerModel.ts',
            'front_end/core/sdk/DOMModel.ts',
            'front_end/core/sdk/DOMStorageModel.ts',
            'front_end/core/sdk/DebuggerModel.ts',
            'front_end/core/sdk/EnhancedTracesParser.ts',
            'front_end/core/sdk/NetworkManager.ts',
            'front_end/core/sdk/NetworkRequest.ts',
            'front_end/core/sdk/OverlayPersistentHighlighter.ts',
            'front_end/core/sdk/PageLoad.ts',
            'front_end/core/sdk/PreloadingModel.ts',
            'front_end/core/sdk/RehydratingConnection.ts',
            'front_end/core/sdk/ResourceTreeModel.ts',
            'front_end/core/sdk/ServiceWorkerCacheModel.ts',
            'front_end/core/sdk/ServiceWorkerManager.ts',
            'front_end/core/sdk/StorageBucketsModel.ts',
            'front_end/core/text_utils/TextUtils.ts',
            'front_end/models/bindings/CompilerScriptMapping.ts',
            'front_end/models/bindings/ResourceMapping.ts',
            'front_end/models/bindings/SASSSourceMapping.ts',
            'front_end/models/bindings/StylesSourceMapping.ts',
            'front_end/models/breakpoints/BreakpointManager.ts',
            'front_end/models/computed_style/ComputedStyleModel.ts',
            'front_end/models/elements/ElementUpdateRecord.ts',
            'front_end/models/emulation/DeviceModeModel.ts',
            'front_end/models/extensions/ExtensionEndpoint.ts',
            'front_end/models/extensions/LanguageExtensionEndpoint.ts',
            'front_end/models/extensions/RecorderExtensionEndpoint.ts',
            'front_end/models/formatter/FormatterWorkerPool.ts',
            'front_end/models/formatter/ScriptFormatter.ts',
            'front_end/models/har/Log.ts',
            'front_end/models/javascript_metadata/JavaScriptMetadata.ts',
            'front_end/models/logs/NetworkLog.ts',
            'front_end/models/logs/RequestResolver.ts',
            'front_end/models/persistence/Automapping.ts',
            'front_end/models/persistence/IsolatedFileSystem.ts',
            'front_end/models/persistence/IsolatedFileSystemManager.ts',
            'front_end/models/persistence/NetworkPersistenceManager.ts',
            'front_end/models/persistence/PersistenceImpl.ts',
            'front_end/models/source_map_scopes/NamesResolver.ts',
            'front_end/models/trace/extras/TraceFilter.ts',
            'front_end/models/trace/extras/TraceTree.ts',
            'front_end/models/trace/handlers/FramesHandler.ts',
            'front_end/models/trace_source_maps_resolver/SourceMapsResolver.ts',
            'front_end/models/workspace/FileManager.ts',
            'front_end/models/workspace/IgnoreListManager.ts',
            'front_end/models/workspace_diff/WorkspaceDiff.ts',
            'front_end/panels/accessibility/ARIAMetadata.ts',
            'front_end/panels/accessibility/AccessibilitySidebarView.ts',
            'front_end/panels/ai_assistance/AiAssistancePanel.ts',
            'front_end/panels/animation/AnimationTimeline.ts',
            'front_end/panels/animation/AnimationUI.ts',
            'front_end/panels/application/AppManifestView.ts',
            'front_end/panels/application/ApplicationPanelSidebar.ts',
            'front_end/panels/application/BackForwardCacheTreeElement.ts',
            'front_end/panels/application/BackgroundServiceModel.ts',
            'front_end/panels/application/BackgroundServiceView.ts',
            'front_end/panels/application/BounceTrackingMitigationsTreeElement.ts',
            'front_end/panels/application/CookieItemsView.ts',
            'front_end/panels/application/CrashReportContextView.ts',
            'front_end/panels/application/DOMStorageItemsView.ts',
            'front_end/panels/application/IndexedDBModel.ts',
            'front_end/panels/application/IndexedDBViews.ts',
            'front_end/panels/application/OpenedWindowDetailsView.ts',
            'front_end/panels/application/ReportingApiTreeElement.ts',
            'front_end/panels/application/ResourcesPanel.ts',
            'front_end/panels/application/ServiceWorkerCacheTreeElement.ts',
            'front_end/panels/application/ServiceWorkerCacheViews.ts',
            'front_end/panels/application/ServiceWorkerUpdateCycleView.ts',
            'front_end/panels/application/ServiceWorkersView.ts',
            'front_end/panels/application/StorageBucketsTreeElement.ts',
            'front_end/panels/application/StorageView.ts',
            'front_end/panels/application/TrustTokensTreeElement.ts',
            'front_end/panels/application/preloading/PreloadingView.ts',
            'front_end/panels/browser_debugger/CategorizedBreakpointsSidebarPane.ts',
            'front_end/panels/common/ExtensionServer.ts',
            'front_end/panels/common/ExtensionView.ts',
            'front_end/panels/console/ConsoleContextSelector.ts',
            'front_end/panels/console/ConsolePrompt.ts',
            'front_end/panels/console/ConsoleView.ts',
            'front_end/panels/console/ConsoleViewMessage.ts',
            'front_end/panels/console/ConsoleViewport.ts',
            'front_end/panels/console_counters/WarningErrorCounter.ts',
            'front_end/panels/coverage/CoverageDecorationManager.ts',
            'front_end/panels/coverage/CoverageModel.ts',
            'front_end/panels/elements/AccessibilityTreeView.ts',
            'front_end/panels/elements/ClassesPaneWidget.ts',
            'front_end/panels/elements/ColorSwatchPopoverIcon.ts',
            'front_end/panels/elements/ComputedStyleWidget.ts',
            'front_end/panels/elements/DOMTreeElementWidget.ts',
            'front_end/panels/elements/ElementStatePaneWidget.ts',
            'front_end/panels/elements/ElementsPanel.ts',
            'front_end/panels/elements/EventListenersWidget.ts',
            'front_end/panels/elements/ImagePreviewPopover.ts',
            'front_end/panels/elements/InspectElementModeController.ts',
            'front_end/panels/elements/LayersWidget.ts',
            'front_end/panels/elements/MarkerDecorator.ts',
            'front_end/panels/elements/MetricsSidebarPane.ts',
            'front_end/panels/elements/PropertiesWidget.ts',
            'front_end/panels/elements/StylePropertiesSection.ts',
            'front_end/panels/elements/StylePropertyHighlighter.ts',
            'front_end/panels/elements/StylePropertyTreeElement.ts',
            'front_end/panels/elements/StylesSidebarPane.ts',
            'front_end/panels/emulation/DeviceModeView.ts',
            'front_end/panels/layer_viewer/LayerDetailsView.ts',
            'front_end/panels/layer_viewer/LayerTreeOutline.ts',
            'front_end/panels/layer_viewer/LayerViewHost.ts',
            'front_end/panels/layer_viewer/Layers3DView.ts',
            'front_end/panels/layer_viewer/PaintProfilerView.ts',
            'front_end/panels/layer_viewer/TransformController.ts',
            'front_end/panels/layers/LayerPaintProfilerView.ts',
            'front_end/panels/layers/LayerTreeModel.ts',
            'front_end/panels/layers/LayersPanel.ts',
            'front_end/panels/lighthouse/LighthouseController.ts',
            'front_end/panels/lighthouse/LighthousePanel.ts',
            'front_end/panels/lighthouse/LighthouseProtocolService.ts',
            'front_end/panels/lighthouse/LighthouseStatusView.ts',
            'front_end/panels/lighthouse/LighthouseTimespanView.ts',
            'front_end/panels/media/EventDisplayTable.ts',
            'front_end/panels/media/EventTimelineView.ts',
            'front_end/panels/media/MainView.ts',
            'front_end/panels/media/MediaModel.ts',
            'front_end/panels/media/PlayerDetailView.ts',
            'front_end/panels/media/PlayerListView.ts',
            'front_end/panels/media/PlayerMessagesView.ts',
            'front_end/panels/media/TickingFlameChart.ts',
            'front_end/panels/media/TickingFlameChartHelpers.ts',
            'front_end/panels/mobile_throttling/ThrottlingManager.ts',
            'front_end/panels/mobile_throttling/ThrottlingSettingsTab.ts',
            'front_end/panels/network/BinaryResourceView.ts',
            'front_end/panels/network/EventSourceMessagesView.ts',
            'front_end/panels/network/NetworkFrameGrouper.ts',
            'front_end/panels/network/NetworkLogViewColumns.ts',
            'front_end/panels/network/NetworkOverview.ts',
            'front_end/panels/network/NetworkPanel.ts',
            'front_end/panels/network/NetworkSearchScope.ts',
            'front_end/panels/network/NetworkWaterfallColumn.ts',
            'front_end/panels/network/RequestConditionsDrawer.ts',
            'front_end/panels/network/RequestCookiesView.ts',
            'front_end/panels/network/ResourceChunkView.ts',
            'front_end/panels/performance_monitor/PerformanceMonitor.ts',
            'front_end/panels/profiler/ProfileDataGrid.ts',
            'front_end/panels/protocol_monitor/ProtocolMonitor.ts',
            'front_end/panels/screencast/InputModel.ts',
            'front_end/panels/screencast/ScreencastView.ts',
            'front_end/panels/security/SecurityModel.ts',
            'front_end/panels/sensors/LocationsSettingsTab.ts',
            'front_end/panels/settings/FrameworkIgnoreListSettingsTab.ts',
            'front_end/panels/settings/SettingsScreen.ts',
            'front_end/panels/settings/emulation/utils/StructuredHeaders.ts',
            'front_end/panels/snippets/ScriptSnippetFileSystem.ts',
            'front_end/panels/snippets/SnippetsQuickOpen.ts',
            'front_end/panels/sources/AddSourceMapURLDialog.ts',
            'front_end/panels/sources/CallStackSidebarPane.ts',
            'front_end/panels/sources/CoveragePlugin.ts',
            'front_end/panels/sources/DebuggerPausedMessage.ts',
            'front_end/panels/sources/DebuggerPlugin.ts',
            'front_end/panels/sources/EditingLocationHistoryManager.ts',
            'front_end/panels/sources/FilePathScoreFunction.ts',
            'front_end/panels/sources/FilteredUISourceCodeListProvider.ts',
            'front_end/panels/sources/OutlineQuickOpen.ts',
            'front_end/panels/sources/SourcesPanel.ts',
            'front_end/panels/sources/SourcesSearchScope.ts',
            'front_end/panels/sources/SourcesView.ts',
            'front_end/panels/sources/UISourceCodeFrame.ts',
            'front_end/panels/sources/WatchExpressionsSidebarPane.ts',
            'front_end/panels/timeline/EventsTimelineTreeView.ts',
            'front_end/panels/timeline/TimelineController.ts',
            'front_end/panels/timeline/TimelineDetailsView.ts',
            'front_end/panels/timeline/TimelineEventOverview.ts',
            'front_end/panels/timeline/TimelineFlameChartDataProvider.ts',
            'front_end/panels/timeline/TimelineLoader.ts',
            'front_end/panels/timeline/TimelinePaintProfilerView.ts',
            'front_end/panels/timeline/TimelinePanel.ts',
            'front_end/panels/timeline/TimelineTreeView.ts',
            'front_end/panels/timeline/TimelineUIUtils.ts',
            'front_end/panels/timeline/TracingLayerTree.ts',
            'front_end/panels/web_audio/WebAudioModel.ts',
            'front_end/panels/web_audio/WebAudioView.ts',
            'front_end/testing/MockIssuesManager.ts',
            'front_end/testing/MockIssuesModel.ts',
            'front_end/testing/MockNetworkLog.ts',
            'front_end/testing/StubIssue.ts',
            'front_end/ui/legacy/ActionRegistration.ts',
            'front_end/ui/legacy/ActionRegistry.ts',
            'front_end/ui/legacy/ContextMenu.ts',
            'front_end/ui/legacy/Dialog.ts',
            'front_end/ui/legacy/DockController.ts',
            'front_end/ui/legacy/DropTarget.ts',
            'front_end/ui/legacy/FilterBar.ts',
            'front_end/ui/legacy/FilterSuggestionBuilder.ts',
            'front_end/ui/legacy/GlassPane.ts',
            'front_end/ui/legacy/InplaceEditor.ts',
            'front_end/ui/legacy/ListControl.ts',
            'front_end/ui/legacy/ListModel.ts',
            'front_end/ui/legacy/ListWidget.ts',
            'front_end/ui/legacy/Panel.ts',
            'front_end/ui/legacy/PopoverHelper.ts',
            'front_end/ui/legacy/ReportView.ts',
            'front_end/ui/legacy/RootView.ts',
            'front_end/ui/legacy/SearchableView.ts',
            'front_end/ui/legacy/ShortcutRegistry.ts',
            'front_end/ui/legacy/SoftContextMenu.ts',
            'front_end/ui/legacy/SoftDropDown.ts',
            'front_end/ui/legacy/SplitWidget.ts',
            'front_end/ui/legacy/SuggestBox.ts',
            'front_end/ui/legacy/TabbedPane.ts',
            'front_end/ui/legacy/TargetCrashedScreen.ts',
            'front_end/ui/legacy/TextPrompt.ts',
            'front_end/ui/legacy/Toolbar.ts',
            'front_end/ui/legacy/Treeoutline.ts',
            'front_end/ui/legacy/UIUtils.ts',
            'front_end/ui/legacy/ViewManager.ts',
            'front_end/ui/legacy/Widget.ts',
            'front_end/ui/legacy/ZoomManager.ts',
            'front_end/ui/legacy/components/color_picker/ContrastDetails.ts',
            'front_end/ui/legacy/components/color_picker/ContrastInfo.ts',
            'front_end/ui/legacy/components/color_picker/ContrastOverlay.ts',
            'front_end/ui/legacy/components/color_picker/Spectrum.ts',
            'front_end/ui/legacy/components/cookie_table/CookiesTable.ts',
            'front_end/ui/legacy/components/data_grid/DataGrid.ts',
            'front_end/ui/legacy/components/data_grid/ShowMoreDataGridNode.ts',
            'front_end/ui/legacy/components/data_grid/ViewportDataGrid.ts',
            'front_end/ui/legacy/components/inline_editor/BezierEditor.ts',
            'front_end/ui/legacy/components/inline_editor/CSSAngle.ts',
            'front_end/ui/legacy/components/inline_editor/CSSAngleEditor.ts',
            'front_end/ui/legacy/components/inline_editor/CSSAngleSwatch.ts',
            'front_end/ui/legacy/components/inline_editor/CSSShadowEditor.ts',
            'front_end/ui/legacy/components/inline_editor/ColorMixSwatch.ts',
            'front_end/ui/legacy/components/inline_editor/ColorSwatch.ts',
            'front_end/ui/legacy/components/inline_editor/SwatchPopoverHelper.ts',
            'front_end/ui/legacy/components/object_ui/CustomPreviewComponent.ts',
            'front_end/ui/legacy/components/object_ui/ObjectPopoverHelper.ts',
            'front_end/ui/legacy/components/object_ui/ObjectPropertiesSection.ts',
            'front_end/ui/legacy/components/perf_ui/ChartViewport.ts',
            'front_end/ui/legacy/components/perf_ui/FilmStripView.ts',
            'front_end/ui/legacy/components/perf_ui/FlameChart.ts',
            'front_end/ui/legacy/components/perf_ui/LineLevelProfile.ts',
            'front_end/ui/legacy/components/perf_ui/OverviewGrid.ts',
            'front_end/ui/legacy/components/perf_ui/PieChart.ts',
            'front_end/ui/legacy/components/perf_ui/TimelineGrid.ts',
            'front_end/ui/legacy/components/perf_ui/TimelineOverviewCalculator.ts',
            'front_end/ui/legacy/components/perf_ui/TimelineOverviewPane.ts',
            'front_end/ui/legacy/components/quick_open/CommandMenu.ts',
            'front_end/ui/legacy/components/quick_open/FilteredListWidget.ts',
            'front_end/ui/legacy/components/quick_open/HelpQuickOpen.ts',
            'front_end/ui/legacy/components/quick_open/QuickOpen.ts',
            'front_end/ui/legacy/components/source_frame/BinaryResourceViewFactory.ts',
            'front_end/ui/legacy/components/source_frame/FontView.ts',
            'front_end/ui/legacy/components/source_frame/JSONView.ts',
            'front_end/ui/legacy/components/source_frame/SourceFrame.ts',
            'front_end/ui/legacy/components/source_frame/XMLView.ts',
            'front_end/ui/legacy/components/utils/Linkifier.ts',
            'front_end/ui/legacy/components/utils/TargetDetachedDialog.ts',
            'front_end/ui/legacy/theme_support/ThemeSupport.ts',
          ],
        },
      ],
    },
  },
  {
    name: 'Enforce scoped light DOM styles rule',
    files: [
      'front_end/**/*.ts',
    ],
    ignores: [
      'front_end/**/*.test.ts',
      'front_end/**/*.test.api.ts',
      'front_end/**/*.docs.ts',
      'front_end/testing/**',
      'front_end/third_party/**',
    ],

    rules: {
      '@devtools/no-unscoped-light-dom-styles': [
        'error',
        {
          // Burndown list of Light DOM widgets with unscoped styles. Do NOT add files to this list.
          // New Light DOM widgets must wrap their styles in '@scope' (see docs/ui_engineering.md#styling).
          burndown: [
            'front_end/entrypoints/node_app/app/NodeConnectionsPanel.ts',
            'front_end/panels/accessibility/AccessibilityNodeView.ts',
            'front_end/panels/ai_assistance/AiAssistancePanel.ts',
            'front_end/panels/ai_assistance/components/ChatInput.ts',
            'front_end/panels/ai_assistance/components/RelevantDataDisclaimer.ts',
            'front_end/panels/application/BackgroundServiceView.ts',
            'front_end/panels/application/ResourcesPanel.ts',
            'front_end/panels/application/ServiceWorkerCacheViews.ts',
            'front_end/panels/application/WebMCPView.ts',
            'front_end/panels/application/components/ProtocolHandlersView.ts',
            'front_end/panels/changes/CombinedDiffView.ts',
            'front_end/panels/console/ConsolePinPane.ts',
            'front_end/panels/console/ConsolePrompt.ts',
            'front_end/panels/console/ConsoleView.ts',
            'front_end/panels/css_overview/CSSOverviewProcessingView.ts',
            'front_end/panels/elements/ElementsPanel.ts',
            'front_end/panels/event_listeners/EventListenersView.ts',
            'front_end/panels/layer_viewer/Layers3DView.ts',
            'front_end/panels/lighthouse/LighthousePanel.ts',
            'front_end/panels/media/PlayerMessagesView.ts',
            'front_end/panels/network/NetworkPanel.ts',
            'front_end/panels/profiler/HeapProfileView.ts',
            'front_end/panels/profiler/ProfileLauncherView.ts',
            'front_end/panels/profiler/ProfilesPanel.ts',
            'front_end/panels/settings/emulation/DevicesSettingsTab.ts',
            'front_end/panels/sources/SourcesPanel.ts',
            'front_end/panels/sources/UISourceCodeFrame.ts',
            'front_end/panels/timeline/ThirdPartyTreeView.ts',
            'front_end/panels/timeline/TimelineMiniMap.ts',
            'front_end/panels/timeline/TimelinePanel.ts',
            'front_end/panels/timeline/TimelineTreeView.ts',
            'front_end/ui/components/dialogs/FreDialog.ts',
            'front_end/ui/components/text_editor/AiCodeGenerationUpgradeDialog.ts',
            'front_end/ui/legacy/FilterBar.ts',
            'front_end/ui/legacy/RootView.ts',
            'front_end/ui/legacy/components/cookie_table/CookiesTable.ts',
            'front_end/ui/legacy/components/data_grid/DataGrid.ts',
            'front_end/ui/legacy/components/object_ui/ObjectPropertiesSection.ts',
            'front_end/ui/legacy/components/perf_ui/ChartViewport.ts',
            'front_end/ui/legacy/components/perf_ui/OverviewGrid.ts',
            'front_end/ui/legacy/components/perf_ui/TimelineGrid.ts',
            'front_end/ui/legacy/components/source_frame/XMLView.ts',
          ],
        },
      ],
    },
  },

  {
    name: 'EsLint rules test',
    files: ['scripts/eslint_rules/tests/**/*'],
    rules: {
      '@eslint-plugin/no-only-tests': 'error',
    },
  },
  {
    name: 'Legacy test runner',
    files: ['front_end/legacy_test_runner/**/*'],
    rules: {
      '@devtools/es-modules-import': 'off',
      '@typescript-eslint/ban-ts-comment': 'off',
      '@typescript-eslint/explicit-function-return-type': 'off',
      '@typescript-eslint/naming-convention': 'off',
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-floating-promises': 'off',
      '@typescript-eslint/no-unused-vars': 'off',
      '@devtools/no-imperative-dom-api': 'off',
      'jsdoc/require-returns-description': 'off',
    },
  },
  {
    name: 'Front-end component docs',
    files: ['front_end/ui/components/docs/**/*.ts', '**/*.docs.ts'],
    rules: {
      // This makes the component doc examples very verbose and doesn't add
      // anything, so we leave return types to the developer within the
      // component_docs folder.
      '@typescript-eslint/explicit-function-return-type': 'off',
      // We use Lit to help render examples sometimes and we don't use
      // {host: this} as often the `this` is the window.
      '@devtools/lit-host-this': 'off',
      '@devtools/no-imperative-dom-api': 'off',
      '@devtools/no-lit-render-outside-of-view': 'off',
    },
  },
  {
    name: 'Keep models/trace isolated',
    files: ['front_end/models/trace/**/*.ts'],
    ignores: [
      'front_end/models/trace/**/*.test.ts',
      'front_end/models/trace/**/*.docs.ts',
    ],
    rules: {
      '@devtools/no-imports-in-directory': [
        'error',
        {
          bannedImportPaths: [
            {
              bannedPath: join(
                  import.meta.dirname,
                  'front_end',
                  'core',
                  'sdk',
                  'sdk.js',
                  ),
              allowTypeImports: true,
            },
          ],
        },
      ],
    },
  },
  {
    name: 'Recorder injected code',
    files: ['front_end/panels/recorder/injected/**/*.ts'],
    rules: {
      // The code is rolled up and tree-shaken independently from the regular entrypoints.
      '@devtools/es-modules-import': 'off',
    },
  },
  {
    name: 'Performance panel file',
    files: ['front_end/ui/legacy/components/perf_ui/**/*.ts'],
    rules: {
      // Enable tracking of canvas save() and
      // restore() calls to try and catch bugs. Only
      // enabled in this folder because it is an
      // expensive rule to run and we do not need it
      // for any code that doesn't use Canvas.
      '@devtools/canvas-context-tracking': 'error',
    },
  },
  {
    name: 'AI Assistance agents',
    files: ['front_end/models/ai_assistance/agents/**/*.ts'],
    rules: {
      '@devtools/no-dynamic-preamble': 'error',
    },
  },
  {
    name: 'TypeScript type-definitions',
    files: ['**/*.d.ts'],
    rules: {
      // Not a useful rule for .d.ts files where we are
      // representing an existing module.
      'no-restricted-syntax': 'off',
    },
  },
  {
    name: 'Config files',
    files: [
      'eslint.config.mjs',
      '**/*/rollup.config.mjs',
      '**/*.rollup.js',
      '**/*/karma.conf.ts',
      '**/*/karma.conf.in.js',
    ],
    rules: {
      // The config operate on the default export
      // So allow it for them
      'no-restricted-syntax': 'off',
    },
  },
  {
    name: 'Mocha test harness setup files',
    files: [
      'front_end/testing/test_setup.ts',
      'test/scripts/mocha_hooks.ts',
      'test/unit/mocha-hooks.ts',
    ],
    rules: {
      // Global Mocha test harness restores Sinon stubs and timers after each test.
      '@devtools/no-manual-sinon-restore': 'off',
    },
  },
]);

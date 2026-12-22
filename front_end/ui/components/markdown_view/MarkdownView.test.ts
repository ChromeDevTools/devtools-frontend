// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as Host from '../../../core/host/host.js';
import * as i18n from '../../../core/i18n/i18n.js';
import * as Deprecation from '../../../generated/Deprecation.js';
import ISSUE_DESCRIPTIONS from '../../../models/issues_manager/description_list.json' with {type : 'json'};
import * as IssuesManager from '../../../models/issues_manager/issues_manager.js';
import {
  assertScreenshot,
  dispatchClickEvent,
  getElementWithinComponent,
  renderElementIntoDOM,
} from '../../../testing/DOMHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {setupSettingsHooks} from '../../../testing/SettingsHelpers.js';
import * as Marked from '../../../third_party/marked/marked.js';
import * as Lit from '../../lit/lit.js';

import * as MarkdownView from './markdown_view.js';

const {html} = Lit;

interface TestToken {
  type: string;
  tokens?: Marked.Marked.Token[];
  text?: string;
  href?: string;
  items?: Object[];
  depth?: number;
}

function getFakeToken(token: TestToken): Marked.Marked.Token {
  return token as unknown as Marked.Marked.Token;
}

function renderTemplateResult(templateResult: Lit.LitTemplate): HTMLElement {
  const container = document.createElement('container');
  Lit.render(templateResult, container);
  return container;
}

describe('MarkdownView', () => {
  describe('tokenizer', () => {
    it('tokenizers links in single quotes', () => {
      assert.deepEqual(Marked.Marked.lexer('\'https://example.test\''), [
        {
          raw: '\'https://example.test\'',
          text: '\'https://example.test\'',
          tokens: [
            {
              raw: '\'',
              text: '\'',
              type: 'text',
              escaped: false,
            },
            {
              href: 'https://example.test',
              raw: 'https://example.test',
              text: 'https://example.test',
              tokens: [
                {
                  raw: 'https://example.test',
                  text: 'https://example.test',
                  type: 'text',
                },
              ],
              type: 'link',
            },
            {
              raw: '\'',
              text: '\'',
              type: 'text',
              escaped: false,
            },
          ],
          type: 'paragraph',
        },
      ] as unknown as Marked.Marked.TokensList);
    });
  });
  describe('MarkdownLitRenderer renderToken', () => {
    const renderer = new MarkdownView.MarkdownView.MarkdownLitRenderer();

    function getRenderedResultString(token: Marked.Marked.Token) {
      return (renderer.renderToken(token) as Lit.TemplateResult).strings.join('');
    }

    it('wraps paragraph tokens in <p> tags', () => {
      const container = renderTemplateResult(renderer.renderToken(getFakeToken({type: 'paragraph', tokens: []})));

      assert.exists(container.querySelector('p'));
    });

    it('wraps an unordered list token in <ul> tags', () => {
      const container = renderTemplateResult(renderer.renderToken(getFakeToken({type: 'list', items: []})));

      assert.exists(container.querySelector('ul'));
    });

    it('wraps list items in <li> tags with content in a span', () => {
      const container = renderTemplateResult(renderer.renderToken(getFakeToken({
        type: 'list_item',
        tokens: [getFakeToken({type: 'text', text: 'item text'})],
      })));
      assert.exists(container.querySelector('li > span.markdown-list-item-content'));
    });

    it('wraps list items with nested block tokens correctly', () => {
      const container = renderTemplateResult(renderer.renderToken(getFakeToken({
        type: 'list_item',
        tokens: [
          getFakeToken({type: 'text', text: 'item text'}),
          getFakeToken({
            type: 'list',
            items: [getFakeToken({type: 'list_item', tokens: [getFakeToken({type: 'text', text: 'nested text'})]})],
          }),
        ],
      })));
      const li = container.querySelector('li');
      assert.exists(li);
      // First child should be a span wrapping the inline text
      const span = li.firstElementChild;
      assert.exists(span);
      assert.isTrue(span.classList.contains('markdown-list-item-content'));
      assert.strictEqual(span.textContent, 'item text');
      // Second child should be the nested list (ul) outside of the span
      const ul = span.nextElementSibling;
      assert.exists(ul);
      assert.strictEqual(ul.tagName.toLowerCase(), 'ul');
    });

    it('wraps a codespan token in <code> tags', () => {
      const container =
          renderTemplateResult(renderer.renderToken(getFakeToken({type: 'codespan', text: 'const foo = 42;'})));

      const code = container.querySelector('code');
      assert.exists(code);
      assert.deepEqual(code.textContent, 'const foo = 42;');
    });

    it('renders childless text tokens as-is', () => {
      const container =
          renderTemplateResult(renderer.renderToken(getFakeToken({type: 'text', text: 'Simple text token'})));

      assert.lengthOf(container.childTextNodes(), 1);
      assert.deepEqual(container.childTextNodes()[0].textContent, 'Simple text token');
    });

    it('renders nested text tokens correctly', () => {
      const container = renderTemplateResult(renderer.renderToken(getFakeToken({
        type: 'text',
        text: 'This text should not be rendered. Only the subtokens!',
        tokens: [
          getFakeToken({type: 'text', text: 'Nested raw text'}),
          getFakeToken({type: 'codespan', text: 'and a nested codespan to boot'}),
        ],
      })));

      assert.notInclude(container.textContent, 'This text should not be rendered. Only the subtokens!');
      assert.include(container.textContent, 'Nested raw text');
      assert.exists(container.querySelector('code'));
      assert.deepEqual(container.querySelector('code')?.textContent, 'and a nested codespan to boot');
    });

    it('throws an error for invalid or unsupported token types', () => {
      assert.throws(() => renderer.renderToken(getFakeToken({type: 'no_way_this_is_a_valid_markdown_token'})));
    });

    it('renders link with valid key', () => {
      MarkdownView.MarkdownLinksMap.markdownLinks.set('exampleLink', 'https://web.dev/');
      const renderResult = renderer.renderToken(getFakeToken({type: 'link', text: 'learn more', href: 'exampleLink'}));
      const container = renderTemplateResult(renderResult);
      const linkElement = container.querySelector('devtools-link');
      assert.isNotNull(linkElement);
      assert.strictEqual(linkElement.getAttribute('href'), 'https://web.dev/');
      assert.strictEqual(linkElement.textContent, 'learn more');
    });

    it('throws an error if invalid link key is provided', () => {
      assert.throws(() => MarkdownView.MarkdownLinksMap.getMarkdownLink('testErrorLink'));
    });

    it('renders icon with valid key', () => {
      MarkdownView.MarkdownImagesMap.markdownImages.set('testExampleImage', {
        src: 'devices',
        isIcon: true,
      });
      const renderResult =
          getRenderedResultString(getFakeToken({type: 'image', text: 'phone', href: 'testExampleImage'}));
      assert.isTrue(renderResult.includes('<devtools-markdown-image'));
    });

    it('renders image with valid key', () => {
      MarkdownView.MarkdownImagesMap.markdownImages.set('exampleImage', {
        src: 'Images/phone-logo.png',
        isIcon: false,
      });
      const renderResult = getRenderedResultString(getFakeToken({type: 'image', text: 'phone', href: 'exampleImage'}));
      assert.isTrue(renderResult.includes('<devtools-markdown-image'));
    });

    it('throws an error if invalid image key is provided', () => {
      assert.throws(() => MarkdownView.MarkdownImagesMap.getMarkdownImage('testErrorImageLink'));
    });
    it('renders a heading correctly', () => {
      const renderResult = getRenderedResultString(getFakeToken({type: 'heading', text: 'a heading text', depth: 3}));

      assert.isTrue(renderResult.includes('<h3'));
    });
    it('renders strong correctly', () => {
      const renderResult = getRenderedResultString(getFakeToken({type: 'strong', text: 'a strong text'}));

      assert.isTrue(renderResult.includes('<strong'));
    });
    it('renders em correctly', () => {
      const renderResult = getRenderedResultString(getFakeToken({type: 'em', text: 'em text'}));

      assert.isTrue(renderResult.includes('<em'));
    });
    it('sets custom classes on the token types', () => {
      renderer.addCustomClasses({em: 'custom-class'});

      const renderResult = renderer.renderToken(getFakeToken({type: 'em', text: 'em text'}));
      const container = renderTemplateResult(renderResult);
      assert.isTrue(
          container.querySelector('em')?.classList.contains('custom-class'), 'Expected custom-class to be applied');
    });
  });

  describe('MarkdownInsightRenderer renderToken', () => {
    const renderer = new MarkdownView.MarkdownView.MarkdownInsightRenderer();

    function getRenderedLitTemplate(token: Marked.Marked.Token) {
      return renderer.renderToken(token) as Lit.TemplateResult;
    }

    function assertRendersSingleCodeUrl(token: Marked.Marked.Token, expectedUrl: string): void {
      const container = renderTemplateResult(renderer.renderToken(token));
      assert.strictEqual(container.textContent, expectedUrl);
      assert.lengthOf(container.querySelectorAll('code'), 1);
      assert.strictEqual(container.querySelector('code')?.textContent, expectedUrl);
    }

    it('renders titled external links as label followed by inline code URL', () => {
      const container = renderTemplateResult(
          renderer.renderToken(getFakeToken({type: 'link', text: 'learn more', href: 'https://example.test'})));
      assert.strictEqual(container.textContent, 'learn more (https://example.test/)');
      assert.strictEqual(container.querySelector('code')?.textContent, 'https://example.test/');
      assert.isNull(container.querySelector('a, devtools-link'));
    });
    it('preserves inline formatting in external link labels', () => {
      const firstToken = Marked.Marked.lexer('[**bold** and `code`](https://example.test/path)')[0];
      assert.exists(firstToken);
      const linkToken = 'tokens' in firstToken ? firstToken.tokens?.find(token => token.type === 'link') : undefined;
      assert.exists(linkToken);
      const container = renderTemplateResult(renderer.renderToken(linkToken));
      assert.strictEqual(container.querySelector('strong')?.textContent, 'bold');
      assert.deepEqual(Array.from(container.querySelectorAll('code')).map(element => element.textContent),
                       ['code', 'https://example.test/path']);
      assert.strictEqual(container.textContent, 'bold and code (https://example.test/path)');
      assert.isNull(container.querySelector('a, devtools-link'));
    });
    it('renders link URLs without a distinct label as a single inline code span', () => {
      assertRendersSingleCodeUrl(getFakeToken({type: 'link', href: 'https://example.test'}), 'https://example.test/');
      assertRendersSingleCodeUrl(getFakeToken({type: 'link', text: '   ', href: 'https://example.test'}),
                                 'https://example.test/');
      assertRendersSingleCodeUrl(
          getFakeToken({type: 'link', text: 'https://example.test', href: 'https://example.test/'}),
          'https://example.test/');
    });
    it('does not render URLs with "javascript:"', () => {
      const result = getRenderedLitTemplate(
          {type: 'link', text: 'learn more', href: 'javascript:alert("test")'} as Marked.Marked.Token);
      assert.isUndefined(result.values[0]);

      const imageResult =
          getRenderedLitTemplate(getFakeToken({type: 'image', text: 'learn more', href: 'javascript:alert("test")'}));
      assert.isUndefined(imageResult.values[0]);
    });
    it('does not render chrome:// URLs', () => {
      const result =
          getRenderedLitTemplate({type: 'link', text: 'learn more', href: 'chrome://settings'} as Marked.Marked.Token);
      assert.isUndefined(result.values[0]);
    });
    it('does not render invalid URLs', () => {
      const result = getRenderedLitTemplate({type: 'link', text: 'learn more', href: '123'} as Marked.Marked.Token);
      assert.isUndefined(result.values[0]);
    });
    it('renders images as text', () => {
      const container = renderTemplateResult(
          renderer.renderToken(getFakeToken({type: 'image', text: 'learn more', href: 'https://example.test'})));
      assert.strictEqual(container.textContent, 'learn more');
      assert.isNull(container.querySelector('code, devtools-markdown-image'));
    });
    it('renders image urls as text', () => {
      const omittedTextContainer =
          renderTemplateResult(renderer.renderToken(getFakeToken({type: 'image', href: 'https://example.test'})));
      assert.strictEqual(omittedTextContainer.textContent, 'https://example.test');
      assert.isNull(omittedTextContainer.querySelector('code, devtools-markdown-image'));

      const emptyTextContainer = renderTemplateResult(
          renderer.renderToken(getFakeToken({type: 'image', text: '', href: 'https://example.test'})));
      assert.strictEqual(emptyTextContainer.textContent, 'https://example.test');
      assert.isNull(emptyTextContainer.querySelector('code, devtools-markdown-image'));
    });
    it('renders headings as headings with the `insight` class', () => {
      const renderResult = getRenderedLitTemplate(getFakeToken({type: 'heading', text: 'a heading text', depth: 3}));
      const container = renderTemplateResult(renderResult);
      assert.isTrue(
          container.querySelector('h3')?.classList.contains('insight'), 'Expected `insight`-class to be applied');
    });
    it('renders unsupported tokens', () => {
      const result = getRenderedLitTemplate({type: 'html', raw: '<!DOCTYPE html>'} as Marked.Marked.Token);
      assert(result.values.join('').includes('<!DOCTYPE html>'));
    });
    it('detects language but default to provided', () => {
      let result =
          renderer.detectCodeLanguage({text: 'const int foo = "bar"', lang: 'cpp'} as Marked.Marked.Tokens.Code);
      assert.strictEqual(result, 'cpp');
      result = renderer.detectCodeLanguage({text: '', lang: 'cpp'} as Marked.Marked.Tokens.Code);
      assert.strictEqual(result, 'cpp');
    });
    it('detects JavaScript language', () => {
      let result = renderer.detectCodeLanguage({text: 'const t = 2', lang: ''} as Marked.Marked.Tokens.Code);
      assert.strictEqual(result, 'js');
      result = renderer.detectCodeLanguage({text: 'let t = 2', lang: ''} as Marked.Marked.Tokens.Code);
      assert.strictEqual(result, 'js');
      result = renderer.detectCodeLanguage({text: 'var t = 2', lang: ''} as Marked.Marked.Tokens.Code);
      assert.strictEqual(result, 'js');
      result = renderer.detectCodeLanguage({text: 'function t(){}', lang: ''} as Marked.Marked.Tokens.Code);
      assert.strictEqual(result, 'js');
      result = renderer.detectCodeLanguage({text: 'async function t(){}', lang: ''} as Marked.Marked.Tokens.Code);
      assert.strictEqual(result, 'js');
      result = renderer.detectCodeLanguage(
          {text: 'import puppeteer from "puppeteer-core"', lang: ''} as Marked.Marked.Tokens.Code);
      assert.strictEqual(result, 'js');
    });
    it('doesn`t detect JavaScript language', () => {
      let result = renderer.detectCodeLanguage({text: 'constant F', lang: ''} as Marked.Marked.Tokens.Code);
      assert.strictEqual(result, '');
      result = renderer.detectCodeLanguage({text: 'variable', lang: ''} as Marked.Marked.Tokens.Code);
      assert.strictEqual(result, '');
      result = renderer.detectCodeLanguage(
          {text: 'functions are better then classes', lang: ''} as Marked.Marked.Tokens.Code);
      assert.strictEqual(result, '');
      result = renderer.detectCodeLanguage(
          {text: 'asynchronous code it hard to understand', lang: ''} as Marked.Marked.Tokens.Code);
      assert.strictEqual(result, '');
    });
    it('detects CSS language', () => {
      let result = renderer.detectCodeLanguage({text: '.myClass {}', lang: ''} as Marked.Marked.Tokens.Code);
      assert.strictEqual(result, 'css');
      result = renderer.detectCodeLanguage({text: '.myClass{}', lang: ''} as Marked.Marked.Tokens.Code);
      assert.strictEqual(result, 'css');
      result = renderer.detectCodeLanguage({text: 'my-component {}', lang: ''} as Marked.Marked.Tokens.Code);
      assert.strictEqual(result, 'css');
      result = renderer.detectCodeLanguage({text: 'my-component::after {}', lang: ''} as Marked.Marked.Tokens.Code);
      assert.strictEqual(result, 'css');
      result = renderer.detectCodeLanguage({text: '.foo::[name="bar"] {}', lang: ''} as Marked.Marked.Tokens.Code);
      assert.strictEqual(result, 'css');
    });

    it('doesn`t detects JSON as CSS language', () => {
      let result = renderer.detectCodeLanguage({text: '{ "test": "test" }', lang: ''} as Marked.Marked.Tokens.Code);
      assert.strictEqual(result, '');
      result = renderer.detectCodeLanguage({text: '{}', lang: ''} as Marked.Marked.Tokens.Code);
      assert.strictEqual(result, '');
      result = renderer.detectCodeLanguage({text: '{\n"test": "test"\n}', lang: ''} as Marked.Marked.Tokens.Code);
      assert.strictEqual(result, '');
    });

    it('gracefully catches errors thrown during token rendering and falls back to raw text', () => {
      class TestRenderer extends MarkdownView.MarkdownView.MarkdownInsightRenderer {
        override templateForToken(): Lit.LitTemplate|null {
          throw new Error('Mock rendering error');
        }
      }
      const errorRenderer = new TestRenderer();

      const consoleErrorStub = sinon.stub(console, 'error');
      const token =
          {type: 'link', text: 'learn more', href: 'https://example.test', raw: '[learn more](https://example.test)'} as
          Marked.Marked.Token;

      const result = errorRenderer.renderToken(token) as Lit.TemplateResult;

      assert.strictEqual(result.values[0], '[learn more](https://example.test)');
      sinon.assert.calledOnce(consoleErrorStub);
    });
  });

  const paragraphText =
      'Single paragraph with a sentence of text and some list items to test that the component works end-to-end.';
  const listItemTexts = ['Simple unordered list item 1', 'Simple unordered list item 2'];
  const markdownString = `
${paragraphText}

* ${listItemTexts[0]}
* ${listItemTexts[1]}
`;

  const renderString =
      (string: string, selector: 'p'|'code'|'devtools-code-block',
       renderer?: MarkdownView.MarkdownView.MarkdownLitRenderer) => {
        const component = new MarkdownView.MarkdownView.MarkdownView();
        renderElementIntoDOM(component);
        component.data = {tokens: Marked.Marked.lexer(string), renderer};
        assert.isNotNull(component.shadowRoot);
        const element = component.shadowRoot.querySelector(selector);
        return element ? element : document.createElement('span');
      };

  describe('component', () => {
    setupLocaleHooks();
    setupSettingsHooks();

    it('renders basic markdown correctly', () => {
      const component = new MarkdownView.MarkdownView.MarkdownView();
      renderElementIntoDOM(component);

      component.data = {tokens: Marked.Marked.lexer(markdownString)};

      assert.isNotNull(component.shadowRoot);

      const paragraphs = Array.from(component.shadowRoot.querySelectorAll('p'));
      assert.lengthOf(paragraphs, 1);
      assert.strictEqual(paragraphs[0].innerText, paragraphText);

      const listItems = Array.from(component.shadowRoot.querySelectorAll('li'));
      assert.lengthOf(listItems, 2);
      assert.deepEqual(listItems.map(item => item.textContent), listItemTexts);
    });

    it('renders a codeblock', () => {
      const codeBlock = renderString(
          `\`\`\`
console.log('test')
\`\`\``,
          'devtools-code-block');
      assert.strictEqual((codeBlock as MarkdownView.CodeBlock.CodeBlock).code, 'console.log(\'test\')');
    });

    it('renders using a custom renderer', () => {
      const codeBlock =
          renderString('`console.log()`', 'code', new class extends MarkdownView.MarkdownView.MarkdownLitRenderer {
            override templateForToken(token: Marked.Marked.Token): Lit.LitTemplate|null {
              if (token.type === 'codespan') {
                return html`<code>overriden</code>`;
              }
              return super.templateForToken(token as Marked.Marked.MarkedToken);
            }
          }());
      assert.strictEqual(codeBlock.innerText, 'overriden');
    });

    it('renders a table', () => {
      const component = new MarkdownView.MarkdownView.MarkdownView();
      renderElementIntoDOM(component);
      const markdownTable = `
| Header 1 | Header 2 |
| :--- | :---: |
| Cell 1 | Cell 2 |
`;
      component.data = {tokens: Marked.Marked.lexer(markdownTable)};
      assert.isNotNull(component.shadowRoot);
      const table = component.shadowRoot.querySelector('table');
      assert.isNotNull(table);
      const headers = Array.from(table!.querySelectorAll('th'));
      assert.lengthOf(headers, 2);
      assert.strictEqual(headers[0].textContent?.trim(), 'Header 1');
      assert.strictEqual(headers[0].style.textAlign, 'left');
      assert.strictEqual(headers[1].textContent?.trim(), 'Header 2');
      assert.strictEqual(headers[1].style.textAlign, 'center');

      const cells = Array.from(table!.querySelectorAll('td'));
      assert.lengthOf(cells, 2);
      assert.strictEqual(cells[0].textContent?.trim(), 'Cell 1');
      assert.strictEqual(cells[0].style.textAlign, 'left');
      assert.strictEqual(cells[1].textContent?.trim(), 'Cell 2');
      assert.strictEqual(cells[1].style.textAlign, 'center');
    });

    it('renders a markdown table matching screenshot', async () => {
      const component = new MarkdownView.MarkdownView.MarkdownView();
      renderElementIntoDOM(component, {includeCommonStyles: true, width: 400, height: 150});
      const markdownTable = `
| Header 1 | Header 2 | Header 3 |
| :--- | :---: | ---: |
| Cell 1 | Cell 2 | Cell 3 |
| Cell 4 | Cell 5 | Cell 6 |
`;
      component.data = {tokens: Marked.Marked.lexer(markdownTable)};
      const table = getElementWithinComponent(component, 'table', HTMLTableElement);
      assert.lengthOf(table.querySelectorAll('th'), 3);
      assert.lengthOf(table.querySelectorAll('td'), 6);
      await assertScreenshot('markdown_view/table.png');
    });
  });

  describe('MarkdownInsightRenderer bare language tag normalization', () => {
    setupLocaleHooks();
    setupSettingsHooks();

    function renderCodeBlock(
        markdown: string,
        renderer: MarkdownView.MarkdownView.MarkdownLitRenderer =
            new MarkdownView.MarkdownView.MarkdownInsightRenderer(),
        ): {codeBlock: MarkdownView.CodeBlock.CodeBlock, tokens: Marked.Marked.TokensList} {
      const component = new MarkdownView.MarkdownView.MarkdownView();
      renderElementIntoDOM(component);
      const tokens = Marked.Marked.lexer(markdown);
      component.data = {tokens, renderer};
      const codeBlock = component.shadowRoot?.querySelector('devtools-code-block');
      assert.exists(codeBlock);
      return {codeBlock, tokens};
    }

    function getHeadingText(codeBlock: MarkdownView.CodeBlock.CodeBlock): string|undefined {
      return codeBlock.shadowRoot?.querySelector('.heading-text')?.textContent?.trim();
    }

    const promoteCases = [
      {lang: 'js', body: '(function() {\n  return 1;\n})();'},
      {lang: 'javascript', body: 'const x = 1;'},
      {lang: 'css', body: 'body {\n  color: red;\n}'},
      {lang: 'html', body: '<div>Hi</div>'},
      {lang: 'xml', body: '<root/>'},
      {lang: 'text', body: 'Plain output'},
      {lang: 'php', body: '<?php echo 1;'},
    ];
    for (const {lang, body} of promoteCases) {
      it(`promotes and strips bare ${lang} language tag on line 1 without mutating input token`, () => {
        const {codeBlock, tokens} = renderCodeBlock(`\`\`\`\n${lang}\n${body}\n\`\`\``);
        assert.strictEqual(codeBlock.code, body);
        assert.strictEqual(getHeadingText(codeBlock), lang);
        const codeToken = tokens[0] as Marked.Marked.Tokens.Code;
        assert.strictEqual(codeToken.lang, '');
        assert.strictEqual(codeToken.text, `${lang}\n${body}`);
      });
    }

    it('promotes and strips bare language tag with trailing spaces and CRLF on line 1', () => {
      const {codeBlock} = renderCodeBlock('```\njs  \r\nconsole.log(1);\n```');
      assert.strictEqual(codeBlock.code, 'console.log(1);');
      assert.strictEqual(getHeadingText(codeBlock), 'js');
    });

    it('copies stripped code without bare language tag when clicking copy button', () => {
      sinon.useFakeTimers({shouldClearNativeTimers: true});
      const copyText = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'copyText').returns();
      const {codeBlock} = renderCodeBlock('```\njs\n(function() { return 1; })();\n```');
      const copyButton = codeBlock.shadowRoot?.querySelector('devtools-button');
      assert.exists(copyButton);
      dispatchClickEvent(copyButton, {bubbles: true, composed: true});
      sinon.assert.calledOnceWithExactly(copyText, '(function() { return 1; })();');
    });

    const preserveCases = [
      {
        label: 'when fence already specifies a language tag',
        markdown: '```text\njs\nconsole.log(1);\n```',
        expectedCode: 'js\nconsole.log(1);',
        expectedHeading: 'text',
      },
      {
        label: 'for indented code blocks',
        markdown: '    js\n    console.log(1);',
        expectedCode: 'js\nconsole.log(1);',
        expectedHeading: 'Code',
      },
      {
        label: 'when language word has leading indentation',
        markdown: '```\n  js\n  console.log(1);\n```',
        expectedCode: '  js\n  console.log(1);',
        expectedHeading: 'Code',
      },
      {
        label: 'when language word is uppercase',
        markdown: '```\nJS\nconsole.log(1);\n```',
        expectedCode: 'JS\nconsole.log(1);',
        expectedHeading: 'Code',
      },
      {
        label: 'for single-line bare language tag',
        markdown: '```\njs\n```',
        expectedCode: 'js',
        expectedHeading: 'Code',
      },
      {
        label: 'when remainder contains only whitespace',
        markdown: '```\njs\n   \n```',
        expectedCode: 'js\n   ',
        expectedHeading: 'Code',
      },
      {
        label: 'for non-allowlisted bare word on line 1',
        markdown: '```\nless\nfile.txt\n```',
        expectedCode: 'less\nfile.txt',
        expectedHeading: 'Code',
      },
      {
        label: 'for indented html tree without leading "<"',
        markdown: '```\nhtml\n  body\n    div.card\n```',
        expectedCode: 'html\n  body\n    div.card',
        expectedHeading: 'Code',
      },
      {
        label: 'for css descendant selector starting with html',
        markdown: '```\nhtml\nbody {\n  margin: 0;\n}\n```',
        expectedCode: 'html\nbody {\n  margin: 0;\n}',
        expectedHeading: 'css',
      },
      {
        label: 'for xml block without leading "<"',
        markdown: '```\nxml\nroot\n  child\n```',
        expectedCode: 'xml\nroot\n  child',
        expectedHeading: 'Code',
      },
    ];
    for (const {label, markdown, expectedCode, expectedHeading} of preserveCases) {
      it(`preserves line 1 ${label}`, () => {
        const {codeBlock} = renderCodeBlock(markdown);
        assert.strictEqual(codeBlock.code, expectedCode);
        assert.strictEqual(getHeadingText(codeBlock), expectedHeading);
      });
    }

    it('leaves static MarkdownLitRenderer untouched', () => {
      const {codeBlock} = renderCodeBlock(
          '```\njs\nconsole.log(1);\n```',
          new MarkdownView.MarkdownView.MarkdownLitRenderer(),
      );
      assert.strictEqual(codeBlock.code, 'js\nconsole.log(1);');
      assert.strictEqual(getHeadingText(codeBlock), 'Code');
    });

    it('normalizes nested code blocks inside list items', () => {
      const {codeBlock} = renderCodeBlock('- Run:\n\n  ```\n  js\n  console.log(1);\n  ```');
      assert.strictEqual(codeBlock.code, 'console.log(1);');
      assert.strictEqual(getHeadingText(codeBlock), 'js');
    });
  });

  describe('renderTextAsMarkdown closing fence normalization', () => {
    setupLocaleHooks();
    setupSettingsHooks();

    const overIndentedMarkdown = [
      '1. **Fix**:',
      '  ```ts',
      '  const a = 1;',
      '    ```',
      '2. **Standardize**: ok',
      '',
      'Closing.',
    ].join('\n');

    function renderMarkdownText(markdown: string, normalizeClosingFences?: boolean): ShadowRoot {
      const container = document.createElement('div');
      renderElementIntoDOM(container);
      Lit.render(
          MarkdownView.MarkdownView.renderTextAsMarkdown(
              markdown,
              new MarkdownView.MarkdownView.MarkdownLitRenderer(),
              normalizeClosingFences === undefined ? undefined : {normalizeClosingFences},
              ),
          container,
      );
      const markdownView = container.querySelector('devtools-markdown-view');
      assert.exists(markdownView?.shadowRoot);
      return markdownView.shadowRoot;
    }

    it('closes over-indented closing fence when normalizeClosingFences is true', () => {
      const shadowRoot = renderMarkdownText(overIndentedMarkdown, true);
      const codeBlock = shadowRoot.querySelector('devtools-code-block');
      assert.exists(codeBlock);
      assert.strictEqual(codeBlock.code, 'const a = 1;');

      const outsideText = shadowRoot.textContent ?? '';
      assert.include(outsideText, 'Standardize');
      assert.include(outsideText, 'Closing.');
    });

    it('keeps strict CommonMark behavior when normalizeClosingFences is omitted', () => {
      const shadowRoot = renderMarkdownText(overIndentedMarkdown);
      const codeBlock = shadowRoot.querySelector('devtools-code-block');
      assert.exists(codeBlock);
      assert.include(codeBlock.code, 'Standardize');
      assert.include(codeBlock.code, 'Closing.');
    });
  });

  describe('escaping', () => {
    it('renders basic escaped non-html tag', () => {
      const paragraph = renderString('<123>', 'p');
      assert.strictEqual(paragraph.innerText, '<123>');
    });

    it('renders all unescaped chars', () => {
      const paragraph = renderString('<>&\'"', 'p');
      assert.strictEqual(paragraph.innerText, '<>&\'"');
    });

    it('renders all escaped chars', () => {
      const paragraph = renderString('&lt;&gt;&amp;&#39;&quot;', 'p');
      assert.strictEqual(paragraph.innerText, '<>&\'"');
    });

    it('renders basic escaped tag inside codespan', () => {
      const codeBlock = renderString('`<123>`', 'code');
      assert.strictEqual(codeBlock.innerText, '<123>');
    });
  });
});

// eslint-disable-next-line @devtools/l10n-filename-matches
const strDeprecation = i18n.i18n.registerUIStrings('generated/Deprecation.ts', Deprecation.UIStrings);
const i18nDeprecationString = i18n.i18n.getLocalizedString.bind(undefined, strDeprecation);

describe('Issue description smoke test', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  // These tests load all the markdown issue descriptions and render each of them once, to make sure
  // syntax and links are valid.
  (ISSUE_DESCRIPTIONS as string[]).forEach(descriptionFile => {
    it(`renders ${descriptionFile} without throwing`, async () => {
      const descriptionContent = await IssuesManager.MarkdownIssueDescription.getMarkdownFileContent(descriptionFile);
      const substitutions = new Map<string, string>();
      for (const match of descriptionContent.matchAll(/\{(PLACEHOLDER_[a-zA-Z][a-zA-Z0-9_]*)\}/g)) {
        substitutions.set(match[1], match[1]);
      }
      const issueDescription =
          IssuesManager.MarkdownIssueDescription.createIssueDescriptionFromRawMarkdown(descriptionContent, {
            file: descriptionFile,
            links: [],
            substitutions,
          });

      assert.isNotEmpty(issueDescription.title, 'Title of a markdown description must never be empty');

      if (issueDescription.markdown.length === 0) {
        // Some markdown descriptions only have a title and no text. In that case
        // we don't have anything to render anyway.
        return;
      }

      const component = new MarkdownView.MarkdownView.MarkdownView();
      renderElementIntoDOM(component);
      component.data = {
        tokens: issueDescription.markdown,
        renderer: new MarkdownView.MarkdownPlaceholderLitRenderer.MarkdownPlaceholderLitRenderer(
            issueDescription.substitutions),
      };

      assert.isNotEmpty(component.shadowRoot!.deepTextContent());
    });
  });

  Object.keys(Deprecation.DEPRECATIONS_METADATA).forEach(deprecation => {
    it(`renders the deprecation description for ${deprecation} without throwing`, async () => {
      const description = (Deprecation.UIStrings as Record<string, string>)[deprecation];
      const issueDescription = await IssuesManager.MarkdownIssueDescription.createIssueDescriptionFromMarkdown({
        file: 'deprecation.md',
        title: 'Deprecated feature used',
        links: [],
        substitutions: new Map([
          ['PLACEHOLDER_message', i18nDeprecationString(description)],
        ]),
      });

      assert.strictEqual(issueDescription.title, 'Deprecated feature used');
      assert.isNotEmpty(issueDescription.markdown);

      const component = new MarkdownView.MarkdownView.MarkdownView();
      renderElementIntoDOM(component);
      component.data = {
        tokens: issueDescription.markdown,
        renderer: new MarkdownView.MarkdownPlaceholderLitRenderer.MarkdownPlaceholderLitRenderer(
            issueDescription.substitutions),
      };

      assert.isNotEmpty(component.shadowRoot!.deepTextContent());
    });
  });
});

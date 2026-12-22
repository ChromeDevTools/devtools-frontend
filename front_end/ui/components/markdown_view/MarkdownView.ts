// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
/* eslint-disable @devtools/no-lit-render-outside-of-view, @devtools/enforce-custom-element-definitions-location */

import './CodeBlock.js';
import './MarkdownImage.js';
import '../../kit/kit.js';

import * as TextUtilsMarkdown from '../../../core/text_utils/markdown/markdown.js';
import * as Marked from '../../../third_party/marked/marked.js';
import * as Lit from '../../lit/lit.js';
import * as VisualLogging from '../../visual_logging/visual_logging.js';

import type * as Codeblock from './CodeBlock.js';
import {getMarkdownLink} from './MarkdownLinksMap.js';
import markdownViewStyles from './markdownView.css.js';

const html = Lit.html;
const render = Lit.render;

export interface MarkdownViewData {
  tokens: Marked.Marked.Token[];
  renderer?: MarkdownLitRenderer;
  animationEnabled?: boolean;
}

export type CodeTokenWithCitation = Marked.Marked.Tokens.Generic&{
  citations: Codeblock.Citation[],
};

export class MarkdownView extends HTMLElement {
  readonly #shadow = this.attachShadow({mode: 'open'});

  #tokenData: readonly Marked.Marked.Token[] = [];
  #renderer = new MarkdownLitRenderer();
  #animationEnabled = false;
  #isAnimating = false;

  set data(data: MarkdownViewData) {
    this.#tokenData = data.tokens;
    if (data.renderer) {
      this.#renderer = data.renderer;
    }

    if (data.animationEnabled) {
      this.#animationEnabled = true;
      this.#renderer.addCustomClasses({
        paragraph: 'pending',
        heading: 'pending',
        list_item: 'pending',
        code: 'pending',
      });
    } else {
      this.#finishAnimations();
    }

    this.#update();
  }

  #finishAnimations(): void {
    const animatingElements = this.#shadow.querySelectorAll('.animating');
    for (const element of animatingElements) {
      element.classList.remove('animating');
    }

    const pendingElements = this.#shadow.querySelectorAll('.pending');
    for (const element of pendingElements) {
      element.classList.remove('pending');
    }
    this.#isAnimating = false;
    this.#animationEnabled = false;
    this.#renderer.removeCustomClasses({
      paragraph: 'pending',
      heading: 'pending',
      list_item: 'pending',
      code: 'pending',
    });
  }

  #animate(): void {
    if (this.#isAnimating) {
      return;
    }

    this.#isAnimating = true;
    const reveal = (): void => {
      const pendingElement = this.#shadow.querySelector('.pending');
      if (!pendingElement) {
        this.#isAnimating = false;
        return;
      }

      pendingElement.addEventListener('animationend', () => {
        pendingElement.classList.remove('animating');
        reveal();
      }, {once: true});

      pendingElement.classList.remove('pending');
      pendingElement.classList.add('animating');
    };

    reveal();
  }

  #update(): void {
    this.#render();

    if (this.#animationEnabled) {
      this.#animate();
    }
  }

  #render(): void {
    // Disabled until https://crbug.com/1079231 is fixed.
    // clang-format off
    render(html`
      <style>${markdownViewStyles}</style>
      <div class='message'>
        ${this.#tokenData.map(token => this.#renderer.renderToken(token))}
      </div>
    `, this.#shadow, {host: this});
    // clang-format on
  }
}

customElements.define('devtools-markdown-view', MarkdownView);

declare global {
  interface HTMLElementTagNameMap {
    'devtools-markdown-view': MarkdownView;
  }
}
const BLOCK_TOKEN_TYPES = new Set<Marked.Marked.Token['type']>([
  'list',
  'code',
  'table',
  'heading',
  'paragraph',
  'blockquote',
]);

/**
 * Lowercase language tags recognized on line 1 of untagged fenced code blocks
 * in `Marked.Marked.Tokens.Code.text` (for example, `js` or `css`). Kept as a
 * curated allowlist of web/DevTools tags to avoid stripping ambiguous words
 * that appear as real first-line commands or text (such as `less`).
 */
const BARE_CODE_BLOCK_LANGUAGES: ReadonlySet<string> = new Set([
  'css',
  'html',
  'javascript',
  'js',
  'json',
  'jsx',
  'php',
  'plaintext',
  'sass',
  'scss',
  'text',
  'ts',
  'tsx',
  'typescript',
  'xml',
]);

/**
 * Works around LLMs placing a code block's language tag on line 1 inside an
 * untagged fence instead of on the opening fence line:
 *
 * ```
 * js
 * console.log(1);
 * ```
 *
 * Promotes an allowlisted lowercase line-1 tag from `token.text` to
 * `token.lang` on a shallow copy so the original Marked token is not mutated.
 */
function normalizeCodeToken(token: Marked.Marked.Tokens.Code): Marked.Marked.Tokens.Code {
  // Only fenced blocks without an opening-fence language tag can suffer from
  // this quirk; 4-space indented blocks and already-tagged fences must keep
  // line 1 verbatim.
  if (token.codeBlockStyle === 'indented' || token.lang?.trim()) {
    return token;
  }
  const newlineIndex = token.text.indexOf('\n');
  if (newlineIndex === -1) {
    return token;
  }
  // Use `trimEnd()` so indented first lines (such as `  js`) are not mistaken
  // for a misplaced fence language tag.
  const firstLine = token.text.slice(0, newlineIndex).trimEnd();
  if (!BARE_CODE_BLOCK_LANGUAGES.has(firstLine)) {
    return token;
  }
  const remainingCode = token.text.slice(newlineIndex + 1);
  const trimmedStart = remainingCode.trimStart();
  // Keep line 1 when there is no non-whitespace body after it (for example,
  // mid-stream before line 2 arrives) so we never render an empty code block.
  if (!trimmedStart) {
    return token;
  }
  // Require leading markup so non-HTML/XML snippets (such as a CSS selector
  // `html\nbody { ... }` or an indented DOM tree) keep their first line.
  if ((firstLine === 'html' || firstLine === 'xml') && !trimmedStart.startsWith('<')) {
    return token;
  }
  return {...token, lang: firstLine, text: remainingCode};
}

/**
 * Identifies block-level tokens (such as nested lists, headings, or tables)
 * that should be rendered outside of the inline typing animation spans.
 */
function isBlockToken(token: Marked.Marked.Token): boolean {
  return BLOCK_TOKEN_TYPES.has(token.type);
}

/**
 * Default renderer is used for the IssuesPanel and allows only well-known images and links to be embedded.
 */
export class MarkdownLitRenderer {
  #customClasses: Record<string, Set<string>> = {};

  addCustomClasses(customClasses: Record<Marked.Marked.Token['type'], string>): void {
    for (const [type, className] of Object.entries(customClasses)) {
      if (!this.#customClasses[type]) {
        this.#customClasses[type] = new Set();
      }
      this.#customClasses[type].add(className);
    }
  }

  removeCustomClasses(customClasses: Record<Marked.Marked.Token['type'], string>): void {
    for (const [type, className] of Object.entries(customClasses)) {
      if (this.#customClasses[type]) {
        this.#customClasses[type].delete(className);
      }
    }
  }

  protected customClassMapForToken(type: Marked.Marked.Token['type']): Lit.Directive.DirectiveResult {
    const classNames = this.#customClasses[type] || new Set();
    const classInfo = Object.fromEntries([...classNames].map(className => [className, true]));
    return Lit.Directives.classMap(classInfo);
  }

  renderChildTokens(token: Marked.Marked.Token): Lit.LitTemplate[] {
    if ('tokens' in token && token.tokens) {
      return token.tokens.map(token => this.renderToken(token));
    }
    throw new Error('Tokens not found');
  }

  /**
   * Unescape will get rid of the escaping done by Marked to avoid double escaping due to escaping it also with lit.
   * Table taken from: front_end/third_party/marked/package/src/helpers.js
   */
  unescape(text: string): string {
    const escapeReplacements = new Map<string, string>([
      ['&amp;', '&'],
      ['&lt;', '<'],
      ['&gt;', '>'],
      ['&quot;', '"'],
      ['&#39;', '\''],
    ]);
    return text.replace(/&(amp|lt|gt|quot|#39);/g, (matchedString: string) => {
      const replacement = escapeReplacements.get(matchedString);
      return replacement ? replacement : matchedString;
    });
  }

  renderText(token: Marked.Marked.Token): Lit.TemplateResult {
    if ('tokens' in token && token.tokens) {
      return html`${this.renderChildTokens(token)}`;
    }
    // Due to unescaping, unescaped html entities (see escapeReplacements' keys) will be rendered
    // as their corresponding symbol while the rest will be rendered as verbatim.
    // Marked's escape function can be found in front_end/third_party/marked/package/src/helpers.js
    return html`${this.unescape('text' in token ? token.text : '')}`;
  }

  renderHeading(heading: Marked.Marked.Tokens.Heading): Lit.TemplateResult {
    const customClass = this.customClassMapForToken('heading');
    switch (heading.depth) {
      case 1:
        return html`<h1 class=${customClass}>${this.renderText(heading)}</h1>`;
      case 2:
        return html`<h2 class=${customClass}>${this.renderText(heading)}</h2>`;
      case 3:
        return html`<h3 class=${customClass}>${this.renderText(heading)}</h3>`;
      case 4:
        return html`<h4 class=${customClass}>${this.renderText(heading)}</h4>`;
      case 5:
        return html`<h5 class=${customClass}>${this.renderText(heading)}</h5>`;
      default:
        return html`<h6 class=${customClass}>${this.renderText(heading)}</h6>`;
    }
  }

  renderCodeBlock(token: Marked.Marked.Tokens.Code): Lit.TemplateResult {
    // clang-format off
    return html`<devtools-code-block
      class=${this.customClassMapForToken('code')}
      .code=${this.unescape(token.text)}
      .codeLang=${token.lang || ''}>
    </devtools-code-block>`;
    // clang-format on
  }

  templateForToken(token: Marked.Marked.MarkedToken): Lit.LitTemplate|null {
    switch (token.type) {
      case 'paragraph':
        return html`<p class=${this.customClassMapForToken('paragraph')}>${this.renderChildTokens(token)}</p>`;
      case 'list':
        return html`<ul class=${this.customClassMapForToken('list')}>${token.items.map(token => {
          return this.renderToken(token);
        })}</ul>`;
      case 'list_item': {
        // Group consecutive inline tokens into a `.markdown-list-item-content` span
        // so that the typing animation (requiring `overflow: hidden`) applies to the text
        // instead of the parent `<li>` element. This keeps the list marker (bullet point)
        // visible immediately. Block-level children (like nested lists) are kept outside
        // of this span to prevent nesting layout issues.
        const childTokens = (token as Marked.Marked.Tokens.ListItem).tokens || [];
        const renderedParts: Lit.TemplateResult[] = [];
        let currentInline: Marked.Marked.Token[] = [];

        const flushInline = (): void => {
          if (currentInline.length > 0) {
            renderedParts.push(
                html`<span class="markdown-list-item-content">${currentInline.map(t => this.renderToken(t))}</span>`);
            currentInline = [];
          }
        };

        for (const child of childTokens) {
          if (isBlockToken(child)) {
            flushInline();
            renderedParts.push(html`${this.renderToken(child)}`);
          } else {
            currentInline.push(child);
          }
        }
        flushInline();

        return html`<li class=${this.customClassMapForToken('list_item')}>${renderedParts}</li>`;
      }
      case 'text':
        return this.renderText(token);
      case 'codespan':
        return html`<code class=${this.customClassMapForToken('codespan')}>${this.unescape(token.text)}</code>`;
      case 'code':
        return this.renderCodeBlock(token);
      case 'space':
        return Lit.nothing;
      case 'link':
        return html`<devtools-link
        class=${this.customClassMapForToken('link')}
        href=${getMarkdownLink(token.href)}
        >${token.text}</devtools-link>`;
      case 'image':
        return html`<devtools-markdown-image
        class=${this.customClassMapForToken('image')}
        .data=${{
          key: token.href, title: token.text,
        }
        }></devtools-markdown-image>`;
      case 'heading':
        return this.renderHeading(token);
      case 'strong':
        return html`<strong class=${this.customClassMapForToken('strong')}>${this.renderText(token)}</strong>`;
      case 'em':
        return html`<em class=${this.customClassMapForToken('em')}>${this.renderText(token)}</em>`;
      case 'table': {
        const tableToken = token as Marked.Marked.Tokens.Table;
        return html`
          <table class=${this.customClassMapForToken('table')}>
            <thead>
              <tr>
                ${tableToken.header.map(cell => html`
                  <th style=${cell.align ? `text-align: ${cell.align}` : ''}>
                    ${cell.tokens.map(t => this.renderToken(t))}
                  </th>
                `)}
              </tr>
            </thead>
            <tbody>
              ${tableToken.rows.map(row => html`
                <tr>
                  ${row.map(cell => html`
                    <td style=${cell.align ? `text-align: ${cell.align}` : ''}>
                      ${cell.tokens.map(t => this.renderToken(t))}
                    </td>
                  `)}
                </tr>
              `)}
            </tbody>
          </table>
        `;
      }
      default:
        return null;
    }
  }

  renderToken(token: Marked.Marked.Token): Lit.LitTemplate {
    const template = this.templateForToken(token as Marked.Marked.MarkedToken);
    if (template === null) {
      throw new Error(`Markdown token type '${token.type}' not supported.`);
    }
    return template;
  }
}

/**
 * Renderer used in Console Insights and AI assistance for the text generated by an LLM.
 */
export class MarkdownInsightRenderer extends MarkdownLitRenderer {
  #citationClickHandler: (index: number) => void;

  constructor(citationClickHandler?: (index: number) => void) {
    super();
    this.#citationClickHandler = citationClickHandler || (() => {});
    this.addCustomClasses({heading: 'insight'});
  }

  override renderToken(token: Marked.Marked.Token): Lit.LitTemplate {
    try {
      const template = this.templateForToken(token as Marked.Marked.MarkedToken);
      if (template === null) {
        return html`${token.raw}`;
      }
      return template;
    } catch (error) {
      // We catch any rendering/lookup errors here so that one bad or malformed
      // token (e.g. an invalid trace link or broken custom reference) does not
      // crash the entire markdown renderer or cause it to fallback completely.
      // Instead, we gracefully fallback to rendering the raw token text.
      console.error('Failed to render markdown token:', error);
      return html`${token.raw}`;
    }
  }

  sanitizeUrl(maybeUrl: string): string|null {
    try {
      const url = new URL(maybeUrl);
      if (url.protocol === 'https:' || url.protocol === 'http:') {
        return url.toString();
      }
      return null;
    } catch {
      return null;
    }
  }

  detectCodeLanguage(token: Marked.Marked.Tokens.Code): string {
    if (token.lang) {
      return token.lang;
    }

    if (/^(\.|#)?[\w:\[\]="'-\.]+ ?{/m.test(token.text) || /^@import/.test(token.text)) {
      return 'css';
    }
    if (/^(var|const|let|function|async|import)\s/.test(token.text)) {
      return 'js';
    }

    return '';
  }

  override templateForToken(token: Marked.Marked.Token): Lit.LitTemplate|null {
    switch (token.type) {
      case 'heading':
        return this.renderHeading(token as Marked.Marked.Tokens.Heading);
      case 'link': {
        const sanitizedUrl = this.sanitizeUrl(token.href);
        if (!sanitizedUrl) {
          return null;
        }
        // Subclasses handle internal DevTools anchors; render external HTTP(S) links as non-clickable text with an inline <code> URL.
        const codeUrl = html`<code class=${this.customClassMapForToken('codespan')}>${sanitizedUrl}</code>`;
        const label = typeof token.text === 'string' ? token.text.trim() : '';
        // Compare against sanitizedUrl so bare URLs normalized with a trailing slash do not duplicate.
        if (label && this.sanitizeUrl(label) !== sanitizedUrl) {
          return html`${this.renderText(token)} (${codeUrl})`;
        }
        return codeUrl;
      }
      case 'image': {
        if (!this.sanitizeUrl(token.href)) {
          return null;
        }
        // Render plain text instead of <img> to avoid fetching untrusted external images.
        return html`${token.text || token.href}`;
      }
      case 'code': {
        const normalizedToken = normalizeCodeToken(token as Marked.Marked.Tokens.Code);
        return html`<devtools-code-block
          class=${this.customClassMapForToken('code')}
          .code=${this.unescape(normalizedToken.text)}
          .codeLang=${this.detectCodeLanguage(normalizedToken)}
          .citations=${(token as CodeTokenWithCitation).citations || []}
          .displayNotice=${true}>
        </devtools-code-block>`;
      }
      case 'citation':
        // clang-format off
        return html`<sup><button
            class="citation"
            jslog=${VisualLogging.link('inline-citation').track({click: true})}
            @click=${this.#citationClickHandler.bind(this, Number(token.linkText))}
          >[${token.linkText}]</button></sup>`;
        // clang-format on
    }
    return super.templateForToken(token as Marked.Marked.MarkedToken);
  }
}

/**
 * Renders Markdown text into a `<devtools-markdown-view>` template, falling back
 * to plain text when lexing or rendering throws.
 *
 * Set `normalizeClosingFences` to `true` for LLM-generated Markdown so
 * over-indented closing code fences are dedented before lexing.
 */
export function renderTextAsMarkdown(text: string, markdownRenderer: MarkdownLitRenderer = new MarkdownLitRenderer(),
                                     {animate, ref: refFn, normalizeClosingFences}: {
                                       animate?: boolean,
                                       ref?: (element?: Element) => void,
                                       normalizeClosingFences?: boolean,
                                     } = {}): Lit.TemplateResult {
  let tokens = [];
  try {
    const markdownText = normalizeClosingFences ? TextUtilsMarkdown.normalizeOverIndentedClosingFences(text) : text;
    tokens = Marked.Marked.lexer(markdownText);
    for (const token of tokens) {
      // Try to render all the tokens to make sure that
      // they all have a template defined for them. If there
      // isn't any template defined for a token, we'll fallback
      // to rendering the text as plain text instead of markdown.
      markdownRenderer.renderToken(token);
    }
  } catch {
    // The tokens were not parsed correctly or
    // one of the tokens are not supported, so we
    // continue to render this as text.
    return html`${text}`;
  }

  // clang-format off
  return html`<devtools-markdown-view
    .data=${{tokens, renderer: markdownRenderer, animationEnabled: animate} as MarkdownViewData}
    ${refFn ? Lit.Directives.ref(refFn) : Lit.nothing}>
  </devtools-markdown-view>`;
  // clang-format on
}

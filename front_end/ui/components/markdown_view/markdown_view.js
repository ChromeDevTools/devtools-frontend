var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// ../../front_end/ui/components/markdown_view/CodeBlock.ts
var CodeBlock_exports = {};
__export(CodeBlock_exports, {
  CodeBlock: () => CodeBlock,
  languageFromToken: () => languageFromToken
});
import "../../kit/kit.js";
import * as i18n from "../../../core/i18n/i18n.js";
import * as CodeMirror from "../../../third_party/codemirror.next/codemirror.next.js";
import * as Buttons from "../buttons/buttons.js";
import * as TextEditor from "../text_editor/text_editor.js";
import * as UI from "../../legacy/legacy.js";
import * as Lit from "../../lit/lit.js";
import * as VisualLogging from "../../visual_logging/visual_logging.js";

// gen/front_end/ui/components/markdown_view/codeBlock.css.js
var codeBlock_css_default = `/*
 * Copyright 2023 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

:host {
  display: block;
  /**
    Adjusts the max height of the code area.
    This can be changed from outside by targeting \\'devtools-code-block\\' element.
  */
  --code-block-max-code-height: none;
}

.codeblock {
  box-sizing: border-box;
  color: var(--sys-color-on-surface);
}

.codeblock .editor-wrapper {
  color: var(--sys-color-on-surface);
  background: var(--code-block-background-color, var(--sys-color-surface2)); /* stylelint-disable-line plugin/use_theme_colors */
  padding: var(--sys-size-5) var(--sys-size-4) 0;
  border-bottom-left-radius: var(--sys-shape-corner-extra-small);
  border-bottom-right-radius: var(--sys-shape-corner-extra-small);
}

.codeblock .editor-wrapper:has(.heading) {
  padding: var(--sys-size-3) var(--sys-size-4) 0;
}

.codeblock:not(:has(.toolbar)) .editor-wrapper {
  border-radius: var(--sys-shape-corner-extra-small);
}

.codeblock .editor-wrapper .code {
  max-height: var(--code-block-max-code-height);
  overflow: auto;
  padding-bottom: var(--sys-size-5);
}

.codeblock.no-toolbar .editor-wrapper {
  position: relative;
}

.codeblock.no-toolbar .copy-button-container {
  position: absolute;
  top: var(--sys-size-4);
  right: var(--sys-size-4);
  z-index: 1;
}

.heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  height: var(--sys-size-11);
}

.heading-text-wrapper {
  display: flex;

  .citation {
    text-decoration: underline;
    color: var(--sys-color-primary);
    background-color: transparent;
    cursor: pointer;
    outline-offset: var(--sys-size-2);
    border: none;
    padding-bottom: var(--sys-size-2);
    font-size: var(--sys-typescale-body5-size);
    font-family: var(--default-font-family);
  }
}

.heading-text {
  font: var(--sys-typescale-body5-bold);
  padding-left: var(--sys-size-4);
  padding-right: var(--sys-size-2);
}

.codeblock .lang {
  padding: var(--sys-size-4) 0;
  flex: 1;
}

.codeblock .copy-button-container {
  display: flex;
  justify-content: center;
  align-items: center;
  font-size: var(--sys-typescale-body5-size);

  span {
    padding-right: var(--sys-size-4);
  }
}

.notice {
  margin-top: var(--sys-size-2);
  padding: var(--sys-size-4) var(--sys-size-5);
  background-color: var(--code-block-background-color, var(--sys-color-surface2)); /* stylelint-disable-line plugin/use_theme_colors */
  border-radius: var(--sys-shape-corner-extra-small);

  .link {
    font: var(--sys-typescale-body4-regular);
    color: var(--sys-color-primary);
    text-decoration-line: underline;
  }
}

.show-all-container {
  display: flex;
  justify-content: center;
  align-items: center;
  padding: var(--sys-size-4) 0;
  background-color: var(--code-block-background-color, var(--sys-color-surface2)); /* stylelint-disable-line plugin/use_theme_colors */
}

/*# sourceURL=${import.meta.resolve("./codeBlock.css")} */`;

// ../../front_end/ui/components/markdown_view/CodeBlock.ts
var { html: html2 } = Lit;
var UIStrings = {
  /**
   * @description The header text if not present and language is not set.
   */
  code: "Code",
  /**
   * @description The title of the button to copy the codeblock from a Markdown view.
   */
  copy: "Copy code",
  /**
   * @description Accessible label for the button to copy the code block, referencing the specific content.
   * @example {Data used} PH1
   */
  copyCodeSnippet: "Copy {PH1} code snippet",
  /**
   * @description The title of the button after it was pressed and the text was copied to clipboard.
   */
  copied: "Copied to clipboard",
  /**
   * @description Disclaimer shown in the code blocks.
   */
  disclaimer: "Use code snippets with caution",
  /**
   * @description The title of the button to show all lines of a code block.
   * @example {5} PH1
   */
  showAllLines: "Show all lines ({PH1} more)"
};
var str_ = i18n.i18n.registerUIStrings("ui/components/markdown_view/CodeBlock.ts", UIStrings);
var i18nString = i18n.i18n.getLocalizedString.bind(void 0, str_);
async function languageFromToken(lang) {
  switch (lang) {
    case "javascript":
    case "js":
    case "jsx":
      return CodeMirror.javascript.javascript({ jsx: true });
    case "typescript":
    case "ts":
      return CodeMirror.javascript.javascript({ typescript: true });
    case "tsx":
      return CodeMirror.javascript.javascript({ typescript: true, jsx: true });
    case "less":
    case "scss":
    case "sass":
    case "css":
      return CodeMirror.css.css();
    case "html":
      return CodeMirror.html.html({ autoCloseTags: false, selfClosingTags: true });
    case "xml":
      return (await CodeMirror.xml()).xml();
    case "cpp":
      return (await CodeMirror.cpp()).cpp();
    case "go":
      return new CodeMirror.LanguageSupport(await CodeMirror.go());
    case "java":
      return (await CodeMirror.java()).java();
    case "kotlin":
      return new CodeMirror.LanguageSupport(await CodeMirror.kotlin());
    case "json":
      return (await CodeMirror.json()).json();
    case "php":
      return (await CodeMirror.php()).php();
    case "python":
    case "py":
      return (await CodeMirror.python()).python();
    case "markdown":
    case "md":
      return (await CodeMirror.markdown()).markdown();
    case "sh":
    case "bash":
      return new CodeMirror.LanguageSupport(await CodeMirror.shell());
    case "dart":
      return new CodeMirror.LanguageSupport(await CodeMirror.dart());
    case "angular":
      return (await CodeMirror.angular()).angular();
    case "svelte":
      return (await CodeMirror.svelte()).svelte();
    case "vue":
      return (await CodeMirror.vue()).vue();
    default:
      return CodeMirror.html.html({ autoCloseTags: false, selfClosingTags: true });
  }
}
var CodeBlock = class extends HTMLElement {
  #shadow = this.attachShadow({ mode: "open" });
  #code = "";
  #codeLang = "";
  #copyTimeout = 1e3;
  #timer;
  #copied = false;
  #editorState;
  #languageConf = new CodeMirror.Compartment();
  #truncationConf = new CodeMirror.Compartment();
  /**
   * Whether to display a notice "​​Use code snippets with caution" in code
   * blocks.
   */
  #displayNotice = false;
  #header;
  #showCopyButton = true;
  #displayToolbar = true;
  #citations = [];
  #displayLimit = Number.MAX_VALUE;
  connectedCallback() {
    void this.#render();
  }
  set code(value) {
    this.#code = value;
    this.#editorState = CodeMirror.EditorState.create({
      doc: this.#code,
      extensions: [
        TextEditor.Config.baseConfiguration(this.#code),
        CodeMirror.EditorState.readOnly.of(true),
        CodeMirror.EditorView.editable.of(false),
        CodeMirror.EditorView.lineWrapping,
        this.#languageConf.of(CodeMirror.javascript.javascript()),
        this.#truncationConf.of([])
      ]
    });
    void this.#render();
  }
  get code() {
    return this.#code;
  }
  set codeLang(value) {
    this.#codeLang = value;
    void this.#render();
  }
  set timeout(value) {
    this.#copyTimeout = value;
    void this.#render();
  }
  set displayNotice(value) {
    this.#displayNotice = value;
    void this.#render();
  }
  set header(header) {
    this.#header = header;
    void this.#render();
  }
  get header() {
    return this.#header;
  }
  set showCopyButton(show) {
    this.#showCopyButton = show;
    void this.#render();
  }
  set citations(citations) {
    this.#citations = citations;
  }
  set displayToolbar(value) {
    this.#displayToolbar = value;
    void this.#render();
  }
  set displayLimit(value) {
    this.#displayLimit = value;
    void this.#render();
  }
  get displayLimit() {
    return this.#displayLimit;
  }
  #onCopy() {
    UI.UIUtils.copyTextToClipboard(this.#code, i18nString(UIStrings.copied));
    this.#copied = true;
    void this.#render();
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => {
      this.#copied = false;
      void this.#render();
    }, this.#copyTimeout);
  }
  #renderNotice() {
    return html2`<p class="notice">
      <devtools-link class="link" href="https://support.google.com/legal/answer/13505487" jslogcontext="code-disclaimer">
        ${i18nString(UIStrings.disclaimer)}
      </devtools-link>
    </p>`;
  }
  #renderCopyButton() {
    return html2`
      <div class="copy-button-container">
        <devtools-button
          .data=${{
      variant: Buttons.Button.Variant.ICON,
      size: Buttons.Button.Size.SMALL,
      jslogContext: "copy",
      iconName: "copy",
      title: i18nString(UIStrings.copy)
    }}
          .accessibleLabel=${this.#header ? i18nString(UIStrings.copyCodeSnippet, { PH1: this.#header }) : i18nString(UIStrings.copy)}
          @click=${this.#onCopy}
        ></devtools-button>
        ${this.#copied ? html2`<span>${i18nString(UIStrings.copied)}</span>` : Lit.nothing}
      </div>`;
  }
  #maybeRenderCitations() {
    if (!this.#citations.length) {
      return Lit.nothing;
    }
    return html2`
      ${this.#citations.map((citation) => html2`
        <button
          class="citation"
          jslog=${VisualLogging.link("inline-citation").track({ click: true })}
          @click=${citation.clickHandler}
        >[${citation.index}]</button>
      `)}
    `;
  }
  async #render() {
    const header = (this.#header ?? this.#codeLang) || i18nString(UIStrings.code);
    if (!this.#editorState) {
      throw new Error("Unexpected: trying to render the text editor without editorState");
    }
    const linesCount = this.#editorState.doc.lines;
    const isTruncated = linesCount > this.#displayLimit;
    Lit.render(
      html2`<div class=${Lit.Directives.classMap({ codeblock: true, "no-toolbar": !this.#displayToolbar })} jslog=${VisualLogging.section("code")}>
      <style>${codeBlock_css_default}</style>
        <div class="editor-wrapper">
        ${this.#displayToolbar ? html2`
          <div class="heading">
            <div class="heading-text-wrapper">
              <h4 class="heading-text">${header}</h4>
              ${this.#maybeRenderCitations()}
            </div>
            ${this.#showCopyButton ? this.#renderCopyButton() : Lit.nothing}
          </div>
        ` : html2`
          ${this.#showCopyButton ? this.#renderCopyButton() : Lit.nothing}
        `}
        <div class="code">
          <devtools-text-editor .state=${this.#editorState}></devtools-text-editor>
        </div>
        ${isTruncated ? html2`
          <div class="show-all-container">
            <devtools-button
              .variant=${Buttons.Button.Variant.OUTLINED}
              .size=${Buttons.Button.Size.SMALL}
              .jslogContext=${"show-all"}
              .title=${i18nString(UIStrings.showAllLines, { PH1: linesCount - this.#displayLimit })}
              @click=${() => {
        this.displayLimit = Number.MAX_VALUE;
      }}
            >${i18nString(UIStrings.showAllLines, { PH1: linesCount - this.#displayLimit })}</devtools-button>
          </div>
        ` : Lit.nothing}
      </div>
      ${this.#displayNotice ? this.#renderNotice() : Lit.nothing}
    </div>`,
      this.#shadow,
      {
        host: this
      }
    );
    const editor = this.#shadow?.querySelector("devtools-text-editor")?.editor;
    if (!editor) {
      return;
    }
    const language = await languageFromToken(this.#codeLang);
    let truncationExtension = [];
    if (isTruncated) {
      truncationExtension = CodeMirror.EditorView.decorations.of(CodeMirror.Decoration.set(
        CodeMirror.Decoration.replace({}).range(
          this.#editorState.doc.line(this.#displayLimit).to,
          this.#editorState.doc.length
        )
      ));
    }
    editor.dispatch({
      effects: [
        this.#languageConf.reconfigure(language),
        this.#truncationConf.reconfigure(truncationExtension)
      ]
    });
  }
};
customElements.define("devtools-code-block", CodeBlock);

// ../../front_end/ui/components/markdown_view/MarkdownImage.ts
var MarkdownImage_exports = {};
__export(MarkdownImage_exports, {
  MarkdownImage: () => MarkdownImage
});
import "../../kit/kit.js";
import * as Lit2 from "../../lit/lit.js";

// gen/front_end/ui/components/markdown_view/markdownImage.css.js
var markdownImage_css_default = `/*
 * Copyright 2021 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.markdown-image {
  display: block;
}

/*# sourceURL=${import.meta.resolve("./markdownImage.css")} */`;

// ../../front_end/ui/components/markdown_view/MarkdownImagesMap.ts
var MarkdownImagesMap_exports = {};
__export(MarkdownImagesMap_exports, {
  getMarkdownImage: () => getMarkdownImage,
  markdownImages: () => markdownImages
});
var markdownImages = /* @__PURE__ */ new Map([]);
var getMarkdownImage = (key) => {
  const image = markdownImages.get(key);
  if (!image) {
    throw new Error(`Markdown image with key '${key}' is not available, please check MarkdownImagesMap.ts`);
  }
  return image;
};

// ../../front_end/ui/components/markdown_view/MarkdownImage.ts
var { html: html3, Directives: { ifDefined } } = Lit2;
var MarkdownImage = class extends HTMLElement {
  #shadow = this.attachShadow({ mode: "open" });
  #imageData;
  #imageTitle;
  set data(data) {
    const { key, title } = data;
    const markdownImage = getMarkdownImage(key);
    this.#imageData = markdownImage;
    this.#imageTitle = title;
    this.#render();
  }
  #getIconComponent() {
    if (!this.#imageData) {
      return Lit2.nothing;
    }
    const { src, color, width = "100%", height = "100%" } = this.#imageData;
    return html3`
      <devtools-icon .data=${{ iconPath: src, color, width, height }}></devtools-icon>
    `;
  }
  #getImageComponent() {
    if (!this.#imageData) {
      return Lit2.nothing;
    }
    const { src, width = "100%", height = "100%" } = this.#imageData;
    return html3`
      <img class="markdown-image" src=${src} alt=${ifDefined(this.#imageTitle)} width=${width} height=${height} />
    `;
  }
  #render() {
    if (!this.#imageData) {
      return;
    }
    const { isIcon } = this.#imageData;
    const imageComponent = isIcon ? this.#getIconComponent() : this.#getImageComponent();
    Lit2.render(
      html3`
      <style>${markdownImage_css_default}</style>
      ${imageComponent}
    `,
      this.#shadow,
      { host: this }
    );
  }
};
customElements.define("devtools-markdown-image", MarkdownImage);

// ../../front_end/ui/components/markdown_view/MarkdownLinksMap.ts
var MarkdownLinksMap_exports = {};
__export(MarkdownLinksMap_exports, {
  getMarkdownLink: () => getMarkdownLink,
  markdownLinks: () => markdownLinks
});
var markdownLinks = /* @__PURE__ */ new Map([
  ["issuesContrastWCAG21AA", "https://www.w3.org/TR/WCAG21/#contrast-minimum"],
  ["issuesContrastWCAG21AAA", "https://www.w3.org/TR/WCAG21/#contrast-enhanced"],
  ["issuesContrastSuggestColor", "https://developers.google.com/web/updates/2020/08/devtools#accessible-color"],
  ["issuesCSPSetStrict", "https://web.dev/strict-csp"],
  [
    "issuesCSPWhyStrictOverAllowlist",
    "https://web.dev/strict-csp/#why-a-strict-csp-is-recommended-over-allowlist-csps"
  ],
  [
    "issueCorsPreflightRequest",
    "https://web.dev/cross-origin-resource-sharing/#preflight-requests-for-complex-http-calls"
  ],
  ["issueQuirksModeDoctype", "https://web.dev/doctype/"],
  ["sameSiteAndSameOrigin", "https://web.dev/same-site-same-origin/"],
  ["punycodeReference", "https://wikipedia.org/wiki/Punycode"],
  // Link URLs for deprecation issues (see blink::Deprecation)
  ["https://xhr.spec.whatwg.org/", "https://xhr.spec.whatwg.org/"],
  ["https://goo.gle/chrome-insecure-origins", "https://goo.gle/chrome-insecure-origins"],
  ["https://webrtc.org/web-apis/chrome/unified-plan/", "https://webrtc.org/web-apis/chrome/unified-plan/"],
  [
    "https://developer.chrome.com/blog/enabling-shared-array-buffer/",
    "https://developer.chrome.com/blog/enabling-shared-array-buffer/"
  ],
  ["https://developer.chrome.com/docs/extensions/mv3/", "https://developer.chrome.com/docs/extensions/mv3/"],
  [
    "https://developer.chrome.com/blog/immutable-document-domain/",
    "https://developer.chrome.com/blog/immutable-document-domain/"
  ],
  [
    "https://github.com/WICG/shared-element-transitions/blob/main/debugging_overflow_on_images.md",
    "https://github.com/WICG/shared-element-transitions/blob/main/debugging_overflow_on_images.md"
  ],
  [
    "https://developer.chrome.com/docs/extensions/reference/privacy/#property-websites-privacySandboxEnabled",
    "https://developer.chrome.com/docs/extensions/reference/privacy/#property-websites-privacySandboxEnabled"
  ],
  ["PNASecureContextRestrictionFeatureStatus", "https://chromestatus.com/feature/5954091755241472"],
  ["https://w3c.github.io/uievents/#legacy-event-types", "https://w3c.github.io/uievents/#legacy-event-types"],
  ["manageCookiesHelpPage", "https://support.google.com/chrome/answer/95647"],
  ["gracePeriodStagedControlExplainer", "https://developers.google.com/privacy-sandbox/blog/grace-period-opt-out"],
  ["signatureHeader", "https://www.rfc-editor.org/rfc/rfc9421.html#name-the-signature-http-field"],
  ["signatureInputHeader", "https://www.rfc-editor.org/rfc/rfc9421.html#name-the-signature-input-http-fi"],
  ["signatureParameters", "https://www.rfc-editor.org/rfc/rfc9421.html#name-signature-parameters"],
  ["sfByteSequence", "https://www.rfc-editor.org/rfc/rfc8941.html#name-byte-sequences"],
  ["sfDictionary", "https://www.rfc-editor.org/rfc/rfc8941.html#name-dictionaries"],
  ["sfInnerList", "https://www.rfc-editor.org/rfc/rfc8941.html#name-inner-lists"],
  ["sfList", "https://www.rfc-editor.org/rfc/rfc8941.html#name-lists"],
  ["sfString", "https://www.rfc-editor.org/rfc/rfc8941.html#name-strings"],
  ["sfToken", "https://www.rfc-editor.org/rfc/rfc8941.html#name-tokens"],
  ["componentParameterSf", "https://www.rfc-editor.org/rfc/rfc9421.html#name-strict-serialization-of-htt"],
  ["componentParameterReq", "https://www.rfc-editor.org/rfc/rfc9421.html#content-request-response"],
  [
    "unencodedDigestHeader",
    "https://lpardue.github.io/draft-pardue-http-identity-digest/draft-pardue-httpbis-identity-digest.html"
  ],
  ["storagePartitioningExplainer", "https://developers.google.com/privacy-sandbox/cookies/storage-partitioning"],
  ["storageAccessAPI", "https://developer.mozilla.org/en-US/docs/Web/API/StorageAccessHandle/createObjectURL"],
  ["https://goo.gle/ps-status", "https://goo.gle/ps-status"],
  [
    "https://privacysandbox.com/news/update-on-plans-for-privacy-sandbox-technologies/",
    "https://privacysandbox.com/news/update-on-plans-for-privacy-sandbox-technologies/"
  ],
  ["urlPatternSpec", "https://urlpattern.spec.whatwg.org/"],
  [
    "SelectivePermissionsInterventionIssue",
    "https://issues.chromium.org/issues/new?component=1456114&title=Selective%20Permissions%20Intervention%20Breakage:%20%3Cyour%20domain%20here%3E&template=0"
  ],
  [
    "GesturelessAdNavigationInterventionIssue",
    "https://issues.chromium.org/issues/new?component=1456114&title=Gestureless%20Ad%20Navigation%20Intervention%20Breakage:%20%3Cyour%20domain%20here%3E&template=0"
  ],
  ["ChromeFilterlistRepository", "https://github.com/chromium/chromium-ads-detection"]
]);
var getMarkdownLink = (key) => {
  if (/^https:\/\/www\.chromestatus\.com\//.test(key)) {
    return key;
  }
  if (/^https:\/\/developer\.chrome\.com\//.test(key)) {
    return key;
  }
  if (/^https:\/\/developers\.google\.com\//.test(key)) {
    return key;
  }
  if (/^https:\/\/web\.dev\//.test(key)) {
    return key;
  }
  if (/^https:\/\/developer\.mozilla\.org\//.test(key)) {
    return key;
  }
  if (key === "https://philipwalton.com/articles/the-state-of-es5-on-the-web/") {
    return key;
  }
  const link3 = markdownLinks.get(key);
  if (!link3) {
    throw new Error(`Markdown link with key '${key}' is not available, please check MarkdownLinksMap.ts`);
  }
  return link3;
};

// ../../front_end/ui/components/markdown_view/MarkdownPlaceholderLitRenderer.ts
var MarkdownPlaceholderLitRenderer_exports = {};
__export(MarkdownPlaceholderLitRenderer_exports, {
  MarkdownPlaceholderLitRenderer: () => MarkdownPlaceholderLitRenderer,
  tokenizeWithPlaceholders: () => tokenizeWithPlaceholders2
});
import * as Platform from "../../../core/platform/platform.js";
import * as TextUtilsMarkdown2 from "../../../core/text_utils/markdown/markdown.js";
import * as Lit4 from "../../lit/lit.js";

// ../../front_end/ui/components/markdown_view/MarkdownView.ts
var MarkdownView_exports = {};
__export(MarkdownView_exports, {
  MarkdownInsightRenderer: () => MarkdownInsightRenderer,
  MarkdownLitRenderer: () => MarkdownLitRenderer,
  MarkdownView: () => MarkdownView,
  renderTextAsMarkdown: () => renderTextAsMarkdown
});
import "../../kit/kit.js";
import * as TextUtilsMarkdown from "../../../core/text_utils/markdown/markdown.js";
import * as Marked from "../../../third_party/marked/marked.js";
import * as Lit3 from "../../lit/lit.js";
import * as VisualLogging2 from "../../visual_logging/visual_logging.js";

// gen/front_end/ui/components/markdown_view/markdownView.css.js
var markdownView_css_default = `/*
 * Copyright 2021 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */
@keyframes typing {
  from { width: 0; }
  to { width: 100%; }
}

@keyframes expand {
  from { height: 0; }
  to { height: auto; }
}

devtools-link {
  color: var(--sys-color-primary);
  outline-offset: var(--sys-size-2);
  text-decoration: underline;
}

.animating {
  overflow: hidden;
  white-space: nowrap;
  animation: typing 0.4s steps(40, end);
}

devtools-code-block.animating {
  animation: expand 0.1s linear;
}

.pending {
  display: none !important; /* stylelint-disable-line declaration-no-important */
}

.message {
  line-height: var(--sys-typescale-body4-line-height);
  font-size: var(--sys-typescale-body4-size);
  color: var(--sys-color-on-surface);
  user-select: text;
}

.message p {
  margin: 0;
}

.message p:not(:first-child) {
  margin-block-start: var(--sys-size-2);
}

.message p:not(:last-child) {
  margin-bottom: var(--sys-size-5);
}

.message ul {
  list-style-type: none;
  padding-inline-start: var(--sys-size-8);
}

.message li {
  margin-top: var(--sys-size-5);
  display: list-item;
  list-style-type: disc;
}

.message li.animating {
  /*
   * The JS animation controller applies the \\'pending\\' and \\'animating\\' classes to the <li>.
   * We need \\'pending\\' (which is \\'display: none\\') on the <li> to hide the bullet point
   * before it starts animating.
   *
   * Once animating, we must override the default \\'.animating\\' styles on the <li> itself
   * to prevent the bullet point from being clipped by \\'overflow: hidden\\'.
   * Instead, we apply the typing animation to the inner \\'.markdown-list-item-content\\' span.
   */
  overflow: visible;
  white-space: normal;
  animation: none;
}

.message li.animating > .markdown-list-item-content {
  display: inline-block;
  vertical-align: top;
  overflow: hidden;
  white-space: nowrap;
  animation: typing 0.4s steps(40, end);
}

.message code {
  color: var(--sys-color-on-surface);
  font-family: var(--monospace-font-family);
  font-size: var(--sys-typescale-monospace-size);
  user-select: text;
  cursor: text;
  /* This is using design tokens when the --code-bacground-color is not provided from outside, e.g. in comments */
  /* stylelint-disable-next-line plugin/use_theme_colors */
  background-color: var(--code-background-color, var(--sys-color-surface4));
  border-radius: var(--sys-size-2);
  padding: var(--sys-size-1) var(--sys-size-3);
}

devtools-code-block {
  margin-bottom: var(--sys-size-5);
}

.citation {
  text-decoration: underline;
  color: var(--sys-color-primary);
  background-color: transparent;
  cursor: pointer;
  outline-offset: var(--sys-size-2);
  border: none;
  padding: 0;
  font-size: var(--sys-typescale-body5-size);
  font-family: var(--default-font-family);
}

h1.insight, h2.insight, h3.insight, h4.insight, h5.insight, h6.insight {
  font: var(--sys-typescale-body4-bold);
  margin: var(--sys-size-1) 0 var(--sys-size-5);
}

.message table {
  border-collapse: collapse;
  margin: var(--sys-size-5) 0;
  width: 100%;
}

.message th,
.message td {
  border: var(--sys-size-1) solid var(--sys-color-divider);
  padding: var(--sys-size-4) var(--sys-size-5);
}

.message th {
  background-color: var(--sys-color-surface2);
  font-weight: bold;
}

/*# sourceURL=${import.meta.resolve("./markdownView.css")} */`;

// ../../front_end/ui/components/markdown_view/MarkdownView.ts
var html5 = Lit3.html;
var render4 = Lit3.render;
var MarkdownView = class extends HTMLElement {
  #shadow = this.attachShadow({ mode: "open" });
  #tokenData = [];
  #renderer = new MarkdownLitRenderer();
  #animationEnabled = false;
  #isAnimating = false;
  set data(data) {
    this.#tokenData = data.tokens;
    if (data.renderer) {
      this.#renderer = data.renderer;
    }
    if (data.animationEnabled) {
      this.#animationEnabled = true;
      this.#renderer.addCustomClasses({
        paragraph: "pending",
        heading: "pending",
        list_item: "pending",
        code: "pending"
      });
    } else {
      this.#finishAnimations();
    }
    this.#update();
  }
  #finishAnimations() {
    const animatingElements = this.#shadow.querySelectorAll(".animating");
    for (const element of animatingElements) {
      element.classList.remove("animating");
    }
    const pendingElements = this.#shadow.querySelectorAll(".pending");
    for (const element of pendingElements) {
      element.classList.remove("pending");
    }
    this.#isAnimating = false;
    this.#animationEnabled = false;
    this.#renderer.removeCustomClasses({
      paragraph: "pending",
      heading: "pending",
      list_item: "pending",
      code: "pending"
    });
  }
  #animate() {
    if (this.#isAnimating) {
      return;
    }
    this.#isAnimating = true;
    const reveal = () => {
      const pendingElement = this.#shadow.querySelector(".pending");
      if (!pendingElement) {
        this.#isAnimating = false;
        return;
      }
      pendingElement.addEventListener("animationend", () => {
        pendingElement.classList.remove("animating");
        reveal();
      }, { once: true });
      pendingElement.classList.remove("pending");
      pendingElement.classList.add("animating");
    };
    reveal();
  }
  #update() {
    this.#render();
    if (this.#animationEnabled) {
      this.#animate();
    }
  }
  #render() {
    render4(html5`
      <style>${markdownView_css_default}</style>
      <div class='message'>
        ${this.#tokenData.map((token) => this.#renderer.renderToken(token))}
      </div>
    `, this.#shadow, { host: this });
  }
};
customElements.define("devtools-markdown-view", MarkdownView);
var BLOCK_TOKEN_TYPES = /* @__PURE__ */ new Set([
  "list",
  "code",
  "table",
  "heading",
  "paragraph",
  "blockquote"
]);
var BARE_CODE_BLOCK_LANGUAGES = /* @__PURE__ */ new Set([
  "css",
  "html",
  "javascript",
  "js",
  "json",
  "jsx",
  "php",
  "plaintext",
  "sass",
  "scss",
  "text",
  "ts",
  "tsx",
  "typescript",
  "xml"
]);
function normalizeCodeToken(token) {
  if (token.codeBlockStyle === "indented" || token.lang?.trim()) {
    return token;
  }
  const newlineIndex = token.text.indexOf("\n");
  if (newlineIndex === -1) {
    return token;
  }
  const firstLine = token.text.slice(0, newlineIndex).trimEnd();
  if (!BARE_CODE_BLOCK_LANGUAGES.has(firstLine)) {
    return token;
  }
  const remainingCode = token.text.slice(newlineIndex + 1);
  const trimmedStart = remainingCode.trimStart();
  if (!trimmedStart) {
    return token;
  }
  if ((firstLine === "html" || firstLine === "xml") && !trimmedStart.startsWith("<")) {
    return token;
  }
  return { ...token, lang: firstLine, text: remainingCode };
}
function isBlockToken(token) {
  return BLOCK_TOKEN_TYPES.has(token.type);
}
var MarkdownLitRenderer = class {
  #customClasses = {};
  addCustomClasses(customClasses) {
    for (const [type, className] of Object.entries(customClasses)) {
      if (!this.#customClasses[type]) {
        this.#customClasses[type] = /* @__PURE__ */ new Set();
      }
      this.#customClasses[type].add(className);
    }
  }
  removeCustomClasses(customClasses) {
    for (const [type, className] of Object.entries(customClasses)) {
      if (this.#customClasses[type]) {
        this.#customClasses[type].delete(className);
      }
    }
  }
  customClassMapForToken(type) {
    const classNames = this.#customClasses[type] || /* @__PURE__ */ new Set();
    const classInfo = Object.fromEntries([...classNames].map((className) => [className, true]));
    return Lit3.Directives.classMap(classInfo);
  }
  renderChildTokens(token) {
    if ("tokens" in token && token.tokens) {
      return token.tokens.map((token2) => this.renderToken(token2));
    }
    throw new Error("Tokens not found");
  }
  /**
   * Unescape will get rid of the escaping done by Marked to avoid double escaping due to escaping it also with lit.
   * Table taken from: front_end/third_party/marked/package/src/helpers.js
   */
  unescape(text) {
    const escapeReplacements = /* @__PURE__ */ new Map([
      ["&amp;", "&"],
      ["&lt;", "<"],
      ["&gt;", ">"],
      ["&quot;", '"'],
      ["&#39;", "'"]
    ]);
    return text.replace(/&(amp|lt|gt|quot|#39);/g, (matchedString) => {
      const replacement = escapeReplacements.get(matchedString);
      return replacement ? replacement : matchedString;
    });
  }
  renderText(token) {
    if ("tokens" in token && token.tokens) {
      return html5`${this.renderChildTokens(token)}`;
    }
    return html5`${this.unescape("text" in token ? token.text : "")}`;
  }
  renderHeading(heading) {
    const customClass = this.customClassMapForToken("heading");
    switch (heading.depth) {
      case 1:
        return html5`<h1 class=${customClass}>${this.renderText(heading)}</h1>`;
      case 2:
        return html5`<h2 class=${customClass}>${this.renderText(heading)}</h2>`;
      case 3:
        return html5`<h3 class=${customClass}>${this.renderText(heading)}</h3>`;
      case 4:
        return html5`<h4 class=${customClass}>${this.renderText(heading)}</h4>`;
      case 5:
        return html5`<h5 class=${customClass}>${this.renderText(heading)}</h5>`;
      default:
        return html5`<h6 class=${customClass}>${this.renderText(heading)}</h6>`;
    }
  }
  renderCodeBlock(token) {
    return html5`<devtools-code-block
      class=${this.customClassMapForToken("code")}
      .code=${this.unescape(token.text)}
      .codeLang=${token.lang || ""}>
    </devtools-code-block>`;
  }
  templateForToken(token) {
    switch (token.type) {
      case "paragraph":
        return html5`<p class=${this.customClassMapForToken("paragraph")}>${this.renderChildTokens(token)}</p>`;
      case "list":
        return html5`<ul class=${this.customClassMapForToken("list")}>${token.items.map((token2) => {
          return this.renderToken(token2);
        })}</ul>`;
      case "list_item": {
        const childTokens = token.tokens || [];
        const renderedParts = [];
        let currentInline = [];
        const flushInline = () => {
          if (currentInline.length > 0) {
            renderedParts.push(
              html5`<span class="markdown-list-item-content">${currentInline.map((t) => this.renderToken(t))}</span>`
            );
            currentInline = [];
          }
        };
        for (const child of childTokens) {
          if (isBlockToken(child)) {
            flushInline();
            renderedParts.push(html5`${this.renderToken(child)}`);
          } else {
            currentInline.push(child);
          }
        }
        flushInline();
        return html5`<li class=${this.customClassMapForToken("list_item")}>${renderedParts}</li>`;
      }
      case "text":
        return this.renderText(token);
      case "codespan":
        return html5`<code class=${this.customClassMapForToken("codespan")}>${this.unescape(token.text)}</code>`;
      case "code":
        return this.renderCodeBlock(token);
      case "space":
        return Lit3.nothing;
      case "link":
        return html5`<devtools-link
        class=${this.customClassMapForToken("link")}
        href=${getMarkdownLink(token.href)}
        >${token.text}</devtools-link>`;
      case "image":
        return html5`<devtools-markdown-image
        class=${this.customClassMapForToken("image")}
        .data=${{
          key: token.href,
          title: token.text
        }}></devtools-markdown-image>`;
      case "heading":
        return this.renderHeading(token);
      case "strong":
        return html5`<strong class=${this.customClassMapForToken("strong")}>${this.renderText(token)}</strong>`;
      case "em":
        return html5`<em class=${this.customClassMapForToken("em")}>${this.renderText(token)}</em>`;
      case "table": {
        const tableToken = token;
        return html5`
          <table class=${this.customClassMapForToken("table")}>
            <thead>
              <tr>
                ${tableToken.header.map((cell) => html5`
                  <th style=${cell.align ? `text-align: ${cell.align}` : ""}>
                    ${cell.tokens.map((t) => this.renderToken(t))}
                  </th>
                `)}
              </tr>
            </thead>
            <tbody>
              ${tableToken.rows.map((row) => html5`
                <tr>
                  ${row.map((cell) => html5`
                    <td style=${cell.align ? `text-align: ${cell.align}` : ""}>
                      ${cell.tokens.map((t) => this.renderToken(t))}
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
  renderToken(token) {
    const template = this.templateForToken(token);
    if (template === null) {
      throw new Error(`Markdown token type '${token.type}' not supported.`);
    }
    return template;
  }
};
var MarkdownInsightRenderer = class extends MarkdownLitRenderer {
  #citationClickHandler;
  constructor(citationClickHandler) {
    super();
    this.#citationClickHandler = citationClickHandler || (() => {
    });
    this.addCustomClasses({ heading: "insight" });
  }
  renderToken(token) {
    try {
      const template = this.templateForToken(token);
      if (template === null) {
        return html5`${token.raw}`;
      }
      return template;
    } catch (error) {
      console.error("Failed to render markdown token:", error);
      return html5`${token.raw}`;
    }
  }
  sanitizeUrl(maybeUrl) {
    try {
      const url = new URL(maybeUrl);
      if (url.protocol === "https:" || url.protocol === "http:") {
        return url.toString();
      }
      return null;
    } catch {
      return null;
    }
  }
  detectCodeLanguage(token) {
    if (token.lang) {
      return token.lang;
    }
    if (/^(\.|#)?[\w:\[\]="'-\.]+ ?{/m.test(token.text) || /^@import/.test(token.text)) {
      return "css";
    }
    if (/^(var|const|let|function|async|import)\s/.test(token.text)) {
      return "js";
    }
    return "";
  }
  templateForToken(token) {
    switch (token.type) {
      case "heading":
        return this.renderHeading(token);
      case "link": {
        const sanitizedUrl = this.sanitizeUrl(token.href);
        if (!sanitizedUrl) {
          return null;
        }
        const codeUrl = html5`<code class=${this.customClassMapForToken("codespan")}>${sanitizedUrl}</code>`;
        const label = typeof token.text === "string" ? token.text.trim() : "";
        if (label && this.sanitizeUrl(label) !== sanitizedUrl) {
          return html5`${this.renderText(token)} (${codeUrl})`;
        }
        return codeUrl;
      }
      case "image": {
        if (!this.sanitizeUrl(token.href)) {
          return null;
        }
        return html5`${token.text || token.href}`;
      }
      case "code": {
        const normalizedToken = normalizeCodeToken(token);
        return html5`<devtools-code-block
          class=${this.customClassMapForToken("code")}
          .code=${this.unescape(normalizedToken.text)}
          .codeLang=${this.detectCodeLanguage(normalizedToken)}
          .citations=${token.citations || []}
          .displayNotice=${true}>
        </devtools-code-block>`;
      }
      case "citation":
        return html5`<sup><button
            class="citation"
            jslog=${VisualLogging2.link("inline-citation").track({ click: true })}
            @click=${this.#citationClickHandler.bind(this, Number(token.linkText))}
          >[${token.linkText}]</button></sup>`;
    }
    return super.templateForToken(token);
  }
};
function renderTextAsMarkdown(text, markdownRenderer = new MarkdownLitRenderer(), { animate, ref: refFn, normalizeClosingFences } = {}) {
  let tokens = [];
  try {
    const markdownText = normalizeClosingFences ? TextUtilsMarkdown.normalizeOverIndentedClosingFences(text) : text;
    tokens = Marked.Marked.lexer(markdownText);
    for (const token of tokens) {
      markdownRenderer.renderToken(token);
    }
  } catch {
    return html5`${text}`;
  }
  return html5`<devtools-markdown-view
    .data=${{ tokens, renderer: markdownRenderer, animationEnabled: animate }}
    ${refFn ? Lit3.Directives.ref(refFn) : Lit3.nothing}>
  </devtools-markdown-view>`;
}

// ../../front_end/ui/components/markdown_view/MarkdownPlaceholderLitRenderer.ts
var { html: html6 } = Lit4;
var tokenizeWithPlaceholders2 = TextUtilsMarkdown2.tokenizeWithPlaceholders;
var MarkdownPlaceholderLitRenderer = class extends MarkdownLitRenderer {
  #substitutions;
  constructor(substitutions) {
    super();
    this.#substitutions = substitutions;
  }
  #resolvePlaceholder(key, raw) {
    const replacement = this.#substitutions?.get(key) ?? this.#substitutions?.get(key.replace(/^PLACEHOLDER_/, ""));
    return replacement !== void 0 ? Platform.StringUtilities.safeEscapeUnicode(replacement) : raw;
  }
  unescape(text) {
    return super.unescape(text).replace(
      TextUtilsMarkdown2.VALID_PLACEHOLDER_MATCH_PATTERN,
      (raw, key) => this.#resolvePlaceholder(key, raw)
    );
  }
  templateForToken(token) {
    if (token.type === "placeholder") {
      const placeholder = token;
      const value = this.#resolvePlaceholder(placeholder.key, placeholder.raw);
      return html6`<span class="markdown-placeholder">${value}</span>`;
    }
    if (token.type === "link" && token.text.includes("{PLACEHOLDER_")) {
      return html6`<devtools-link
        class=${this.customClassMapForToken("link")}
        href=${getMarkdownLink(token.href)}
        >${this.renderText(token)}</devtools-link>`;
    }
    if (token.type === "image" && token.text.includes("{PLACEHOLDER_")) {
      return html6`<devtools-markdown-image
        class=${this.customClassMapForToken("image")}
        .data=${{
        key: token.href,
        title: this.unescape(token.text)
      }}></devtools-markdown-image>`;
    }
    return super.templateForToken(token);
  }
};
export {
  CodeBlock_exports as CodeBlock,
  MarkdownImage_exports as MarkdownImage,
  MarkdownImagesMap_exports as MarkdownImagesMap,
  MarkdownLinksMap_exports as MarkdownLinksMap,
  MarkdownPlaceholderLitRenderer_exports as MarkdownPlaceholderLitRenderer,
  MarkdownView_exports as MarkdownView
};
//# sourceMappingURL=markdown_view.js.map

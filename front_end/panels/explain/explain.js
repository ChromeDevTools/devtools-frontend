// ../../front_end/panels/explain/components/ConsoleInsight.ts
import "../../ui/components/spinners/spinners.js";
import "../../ui/kit/kit.js";
import * as Common from "../../core/common/common.js";
import * as Host from "../../core/host/host.js";
import * as i18n from "../../core/i18n/i18n.js";
import * as Root from "../../core/root/root.js";
import * as AiAssistanceModel from "../../models/ai_assistance/ai_assistance.js";
import * as Marked from "../../third_party/marked/marked.js";
import * as Buttons from "../../ui/components/buttons/buttons.js";
import * as MarkdownView from "../../ui/components/markdown_view/markdown_view.js";
import * as UI from "../../ui/legacy/legacy.js";
import * as Lit from "../../ui/lit/lit.js";
import * as VisualLogging from "../../ui/visual_logging/visual_logging.js";
import * as Console from "../console/console.js";

// gen/front_end/panels/explain/components/consoleInsight.css.js
var consoleInsight_css_default = `/*
 * Copyright 2023 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */
@scope to (devtools-widget > *) {
  * {
    padding: 0;
    margin: 0;
    box-sizing: border-box;
  }

  :scope {
    font-family: var(--default-font-family);
    font-size: inherit;
    display: block;
  }

  .wrapper {
    background-color: var(--sys-color-cdt-base-container);
    border-radius: var(--sys-shape-corner-medium);
    container-type: inline-size;
    display: grid;
    animation: expand var(--sys-motion-duration-medium2) var(--sys-motion-easing-emphasized) forwards;
  }

  .wrapper.closing {
    animation: collapse var(--sys-motion-duration-medium2) var(--sys-motion-easing-emphasized) forwards;
  }

  @keyframes expand {
    from {
      grid-template-rows: 0fr;
    }

    to {
      grid-template-rows: 1fr;
    }
  }

  @keyframes collapse {
    from {
      grid-template-rows: 1fr;
    }

    to {
      grid-template-rows: 0fr;
      padding-top: 0;
      padding-bottom: 0;
    }
  }

  .animation-wrapper {
    overflow: hidden;
    padding: var(--sys-size-6) var(--sys-size-8);
  }

  header {
    display: flex;
    flex-direction: row;
    gap: var(--sys-size-4);
    color: var(--sys-color-on-surface);
    font-size: var(--sys-typescale-body3-size);
    font-style: normal;
    font-weight: 500;
    margin-bottom: var(--sys-size-6);
    align-items: center;
  }

  header:focus-visible {
    outline: none;
  }

  header > .filler {
    display: flex;
    flex-direction: row;
    gap: var(--sys-size-5);
    align-items: center;
    flex: 1;
  }

  .reminder-container {
    border-radius: var(--sys-size-5);
    background-color: var(--sys-color-surface4);
    padding: var(--sys-size-8);
    font-weight: var(--ref-typeface-weight-medium);

    h3 {
      font: inherit;
    }
  }

  .reminder-items {
    display: grid;
    grid-template-columns: var(--sys-size-8) auto;
    gap: var(--sys-size-5) var(--sys-size-6);
    margin-top: var(--sys-size-6);
    line-height: var(--sys-size-8);
    font-weight: var(--ref-typeface-weight-regular);
  }

  main {
    color: var(--sys-color-on-surface);
    font-size: var(--sys-typescale-body4-size);
    font-style: normal;
    font-weight: 400;
    line-height: var(--sys-size-9);

    p {
      margin-block: 1em;
    }

    ul {
      list-style-type: none;
      list-style-position: inside;
      padding-inline-start: 0.2em;

      li {
        display: list-item;
        list-style-type: disc;
        list-style-position: outside;
        margin-inline-start: 1em;
      }

      li::marker {
        font-size: var(--sys-typescale-body5-size);
        line-height: 1;
      }
    }

    label {
      display: inline-flex;
      flex-direction: row;
      gap: 0.5em;

      input,
      span {
        vertical-align: middle;
      }
    }
  }

  .opt-in-teaser {
    display: flex;
    gap: var(--sys-size-5);
  }

  devtools-markdown-view {
    margin-bottom: var(--sys-size-6);
  }

  footer {
    display: flex;
    flex-direction: row;
    align-items: center;
    color: var(--sys-color-on-surface);
    font-style: normal;
    font-weight: 400;
    line-height: normal;
    margin-top: var(--sys-size-7);
    gap: var(--sys-size-13);
  }

  @container (max-width: 600px) {
    footer {
      gap: var(--sys-size-5);
    }
  }

  footer > .filler {
    flex: 1;
  }

  footer .rating {
    display: flex;
    flex-direction: row;
    gap: var(--sys-size-5);
  }

  .buttons {
    display: flex;
    gap: var(--sys-size-3);
  }

  @media (width <= 500px) {
    .buttons {
      flex-wrap: wrap;
    }
  }

  main .buttons {
    margin-top: var(--sys-size-6);
  }

  .disclaimer {
    display: flex;
    gap: var(--sys-size-2);
    color: var(--sys-color-on-surface-subtle);
    font-size: var(--sys-typescale-body5-size);
    align-items: flex-start;
    flex-direction: column;
  }

  .link {
    color: var(--sys-color-primary);
    text-decoration-line: underline;

    devtools-icon {
      color: var(--sys-color-primary);
      width: var(--sys-size-7);
      height: var(--sys-size-7);
    }
  }

  button.link {
    border: none;
    background: none;
    cursor: pointer;
    font: inherit;
  }

  .loader {
    background:
      linear-gradient(
        130deg,
        transparent 0%,
        var(--sys-color-gradient-tertiary) 20%,
        var(--sys-color-gradient-primary) 40%,
        transparent 60%,
        var(--sys-color-gradient-tertiary) 80%,
        var(--sys-color-gradient-primary) 100%
      );
    background-position: 0% 0%;
    background-size: 250% 250%;
    animation: gradient 5s infinite linear;
  }

  @keyframes gradient {
    0% { background-position: 0 0; }
    100% { background-position: 100% 100%; }
  }

  summary {
    font-size: var(--sys-typescale-body4-size);
    font-style: normal;
    font-weight: 400;
    line-height: var(--sys-size-9);
  }

  details {
    overflow: hidden;
    margin-top: var(--sys-size-6);
  }

  ::details-content {
    height: 0;
    transition:
      height var(--sys-motion-duration-short4) var(--sys-motion-easing-emphasized),
      content-visibility var(--sys-motion-duration-short4) var(--sys-motion-easing-emphasized) allow-discrete;
  }

  [open]::details-content {
    height: auto;
  }

  details.references {
    /* This transition is only added because there is no \\'transitionend\\' event in
      JS for the \\'::details-content\\' transition. */
    transition: margin-bottom var(--sys-motion-duration-short4) var(--sys-motion-easing-emphasized);
  }

  details.references[open] {
    /* This transition does not affect the actual UI because of collapsing margins. */
    margin-bottom: var(--sys-size-1);
  }

  h2 {
    display: block;
    font-size: var(--sys-size-7);
    margin: 0;
    font-weight: var(--ref-typeface-weight-medium);
    line-height: var(--sys-size-9);
  }

  h2:focus-visible {
    outline: none;
  }

  .info {
    width: var(--sys-size-9);
    height: var(--sys-size-9);
  }

  .badge {
    background: linear-gradient(135deg, var(--sys-color-gradient-primary), var(--sys-color-gradient-tertiary));
    border-radius: var(--sys-size-3);
    height: var(--sys-size-9);

    devtools-icon {
      margin: var(--sys-size-2);
    }
  }

  .header-icon-container {
    background: linear-gradient(135deg, var(--sys-color-gradient-primary), var(--sys-color-gradient-tertiary));
    border-radius: var(--sys-size-4);
    height: var(--sys-size-13);
    width: var(--sys-size-13);
    display: flex;
    align-items: center;
    justify-content: center;

    devtools-icon[name="lightbulb-spark"] {
      /* Optically center the asymmetric lightbulb-spark icon inside the square badge. */
      position: relative;
      left: var(--sys-size-2);
      bottom: var(--sys-size-1);
    }
  }

  .close-button {
    align-self: flex-start;
  }

  .sources-list {
    padding-left: var(--sys-size-6);
    margin-bottom: var(--sys-size-6);
    list-style: none;
    counter-reset: sources;
    display: grid;
    grid-template-columns: var(--sys-size-9) auto;
    list-style-position: inside;
  }

  .sources-list li {
    display: contents;
  }

  .sources-list li::before {
    counter-increment: sources;
    content: "[" counter(sources) "]";
    display: table-cell;
  }

  .sources-list devtools-link.highlighted {
    animation: highlight-fadeout 2s;
  }

  @keyframes highlight-fadeout {
    from {
      background-color: var(--sys-color-yellow-container);
    }

    to {
      background-color: transparent;
    }
  }

  .references-list {
    padding-left: var(--sys-size-8);
  }

  .references-list li {
    padding-left: var(--sys-size-3);
  }

  details h3 {
    font-size: var(--sys-typescale-body5-size);
    font-weight: var(--ref-typeface-weight-medium);
    text-transform: uppercase;
    color: var(--sys-color-on-surface-subtle);
    padding-left: var(--sys-size-6);
  }

  .error-message {
    font: var(--sys-typescale-body4-bold);
  }

  @scope (.insight-sources) {
    :scope {
      padding: 0;
      margin: 0;
      box-sizing: border-box;
      display: block;
    }

    :scope ul {
      color: var(--sys-color-primary);
      font-size: var(--sys-typescale-body4-size);
      font-style: normal;
      font-weight: 400;
      line-height: var(--sys-typescale-body4-line-height);
      margin-top: var(--sys-size-6);
      padding-inline-start: var(--sys-size-3);
    }

    li {
      list-style-type: none;
    }

    ul .link {
      color: var(--sys-color-primary);
      display: inline-flex !important; /* stylelint-disable-line declaration-no-important */
      align-items: center;
      gap: var(--sys-size-3);
      text-decoration-line: underline;
    }

    devtools-icon {
      height: var(--sys-size-8);
      width: var(--sys-size-8);
      margin-right: var(--sys-size-1);
    }

    devtools-icon[name="open-externally"] {
      color: var(--icon-link);
    }

    .source-disclaimer {
      color: var(--sys-color-on-surface-subtle);
    }
  }
}

/*# sourceURL=${import.meta.resolve("././components/consoleInsight.css")} */`;

// ../../front_end/panels/explain/components/ConsoleInsight.ts
var UIStrings = {
  /**
   * @description The title of the insight source "Console message".
   */
  consoleMessage: "Console message",
  /**
   * @description Title of the insight source 'Stack trace'.
   */
  stackTrace: "Stack trace",
  /**
   * @description The title of the insight source "Network request".
   */
  networkRequest: "Network request",
  /**
   * @description The title of the insight source "Related code".
   */
  relatedCode: "Related code",
  /**
   * @description The title that is shown while the insight is being generated.
   */
  generating: "Generating explanation\u2026",
  /**
   * @description The header that indicates that the content shown is a console
   * insight.
   */
  insight: "Explanation",
  /**
   * @description Title of a button that closes the explanation.
   */
  closeInsight: "Close explanation",
  /**
   * @description The title of the list of source data that was used to generate the insight.
   */
  inputData: "Data used to understand this message",
  /**
   * @description The title of the button that allows submitting positive
   * feedback about the console insight.
   */
  goodResponse: "Good response",
  /**
   * @description The title of the button that allows submitting negative
   * feedback about the console insight.
   */
  badResponse: "Bad response",
  /**
   * @description The title of the button that opens a page to report a legal
   * issue with the console insight.
   */
  report: "Report legal issue",
  /**
   * @description Header text shown when there was an error generating an insight.
   */
  error: "DevTools encountered an error",
  /**
   * @description The message shown when an error has been encountered.
   */
  errorBody: "Something went wrong. Try again.",
  /**
   * @description Label for screen readers that is added to the end of the link
   * title to indicate that the link will be opened in a new tab.
   */
  opensInNewTab: "(opens in a new tab)",
  /**
   * @description The title of a link that allows the user to learn more about
   * the feature.
   */
  learnMore: "Learn more",
  /**
   * @description The error message when the user is not logged in to Chrome.
   */
  notLoggedIn: "This feature is only available when you sign in to Chrome with your Google account",
  /**
   * @description Title of a button which opens the Chrome sign-in page.
   */
  signIn: "Sign in",
  /**
   * @description The header shown when the internet connection is not
   * available.
   */
  offlineHeader: "DevTools can\u2019t reach the internet",
  /**
   * @description Message shown when the user is offline.
   */
  offline: "Check your internet connection and try again",
  /**
   * @description The message shown if the user is not logged in.
   */
  signInToUse: "Sign in to use this feature",
  /**
   * @description The title of the button that searches for the console
   * insight using a search engine instead of using console insights.
   */
  search: "Use search instead",
  /**
   * @description Shown to the user when the network request data is not
   * available and a page reload might populate it.
   */
  reloadRecommendation: "Reload the page to capture related network request data for this message to get a better insight",
  /**
   * @description Shown to the user when they need to enable the console insights feature in settings in order to use it.
   * @example {Console insights in Settings} PH1
   */
  turnOnInSettings: "Turn on {PH1} to use AI assistance for understanding and addressing console warnings and errors",
  /**
   * @description Text for a link to Chrome DevTools Settings.
   */
  settingsLink: "`Console insights` in Settings",
  /**
   * @description The title of the list of references/recitations that were used to generate the insight.
   */
  references: "Sources and related content",
  /**
   * @description Sub-heading for a list of links to URLs which are related to the AI-generated response.
   */
  relatedContent: "Related content",
  /**
   * @description Error message shown when the request to get an AI response times out.
   */
  timedOut: "Generating a response took too long. Please try again.",
  /**
   * @description Text informing the user that AI assistance is not available in Incognito mode or Guest mode.
   */
  notAvailableInIncognitoMode: "AI assistance isn\u2019t available in Incognito mode or Guest mode",
  /**
   * @description Link text prompting the user to verify their Google account before retrying.
   */
  verifyAccount: "Verify your Google account",
  /**
   * @description Error message shown when the user needs to verify their Google account before retrying.
   * @example {Verify your Google account} PH1
   */
  validationRequiredError: "Account verification is required before trying again. {PH1}"
};
var str_ = i18n.i18n.registerUIStrings("panels/explain/components/ConsoleInsight.ts", UIStrings);
var i18nString = i18n.i18n.getLocalizedString.bind(void 0, str_);
var i18nTemplate2 = Lit.i18nTemplate.bind(void 0, str_);
var { render, html, Directives } = Lit;
var { widget } = UI.Widget;
var CloseEvent = class _CloseEvent extends Event {
  static eventName = "closeinsight";
  constructor() {
    super(_CloseEvent.eventName, { composed: true, bubbles: true });
  }
};
function localizeType(sourceType) {
  switch (sourceType) {
    case Console.PromptBuilder.SourceType.MESSAGE:
      return i18nString(UIStrings.consoleMessage);
    case Console.PromptBuilder.SourceType.STACKTRACE:
      return i18nString(UIStrings.stackTrace);
    case Console.PromptBuilder.SourceType.NETWORK_REQUEST:
      return i18nString(UIStrings.networkRequest);
    case Console.PromptBuilder.SourceType.RELATED_CODE:
      return i18nString(UIStrings.relatedCode);
  }
}
var TERMS_OF_SERVICE_URL = "https://policies.google.com/terms";
var PRIVACY_POLICY_URL = "https://policies.google.com/privacy";
var CODE_SNIPPET_WARNING_URL = "https://support.google.com/legal/answer/13505487";
var LEARN_MORE_URL = "https://goo.gle/devtools-console-messages-ai";
var SIGN_IN_URL = "https://accounts.google.com";
var State = /* @__PURE__ */ ((State2) => {
  State2["INSIGHT"] = "insight";
  State2["LOADING"] = "loading";
  State2["ERROR"] = "error";
  State2["SETTING_IS_NOT_TRUE"] = "setting-is-not-true";
  State2["CONSENT_REMINDER"] = "consent-reminder";
  State2["NOT_LOGGED_IN"] = "not-logged-in";
  State2["SYNC_IS_PAUSED"] = "sync-is-paused";
  State2["OFFLINE"] = "offline";
  return State2;
})(State || {});
var markedExtension = {
  name: "citation",
  level: "inline",
  start(src) {
    return src.match(/\[\^/)?.index;
  },
  tokenizer(src) {
    const match = src.match(/^\[\^(\d+)\]/);
    if (match) {
      return {
        type: "citation",
        raw: match[0],
        linkText: Number(match[1])
      };
    }
    return false;
  },
  renderer: () => ""
};
var blockPropagation = (e) => e.stopPropagation();
function renderSearchButton(onSearch) {
  return html`<devtools-button
    @click=${onSearch}
    class="search-button"
    .variant=${Buttons.Button.Variant.OUTLINED}
    .jslogContext=${"search"}
  >
    ${i18nString(UIStrings.search)}
  </devtools-button>`;
}
function renderLearnMoreAboutInsights() {
  return html`<devtools-link href=${LEARN_MORE_URL} class="link" jslogcontext="learn-more">
    ${i18nString(UIStrings.learnMore)}
  </devtools-link>`;
}
function maybeRenderSources(directCitationUrls, highlightedCitationIndex, onCitationAnimationEnd, output) {
  if (!directCitationUrls.length) {
    return Lit.nothing;
  }
  return html`
    <ol class="sources-list">
      ${directCitationUrls.map((url, index) => html`
        <li>
          <devtools-link
            href=${url}
            class=${Directives.classMap({ link: true, highlighted: index === highlightedCitationIndex })}
            jslogcontext="references.console-insights"
            ${Directives.ref((e) => {
    output.citationLinks[index] = e;
  })}
            @animationend=${onCitationAnimationEnd}
          >
            ${url}
          </devtools-link>
        </li>
      `)}
    </ol>
  `;
}
function maybeRenderRelatedContent(relatedUrls, directCitationUrls) {
  if (relatedUrls.length === 0) {
    return Lit.nothing;
  }
  return html`
    ${directCitationUrls.length ? html`<h3>${i18nString(UIStrings.relatedContent)}</h3>` : Lit.nothing}
    <ul class="references-list">
      ${relatedUrls.map((relatedUrl) => html`
        <li>
          <devtools-link
            href=${relatedUrl}
            class="link"
            jslogcontext="references.console-insights"
          >
            ${relatedUrl}
          </devtools-link>
        </li>
      `)}
    </ul>
  `;
}
function renderLoading() {
  return html`
    <div role="presentation" aria-label="Loading" class="loader" style="clip-path: url('#clipPath');">
      <svg width="100%" height="64">
        <clipPath id="clipPath">
          <rect x="0" y="0" width="100%" height="16" rx="8"></rect>
          <rect x="0" y="24" width="100%" height="16" rx="8"></rect>
          <rect x="0" y="48" width="100%" height="16" rx="8"></rect>
        </clipPath>
      </svg>
    </div>`;
}
function renderInsightSourcesList(sources, isPageReloadRecommended) {
  return html`
    <div class="insight-sources">
      <ul>
        ${Directives.repeat(sources, (item) => item.value, (item) => {
    return html`<li><devtools-link class="link" title="${localizeType(item.type)} ${i18nString(UIStrings.opensInNewTab)}" href="data:text/plain;charset=utf-8,${encodeURIComponent(item.value)}" .jslogContext=${"source-" + item.type}>
            <devtools-icon name="open-externally"></devtools-icon>
            ${localizeType(item.type)}
          </devtools-link></li>`;
  })}
        ${isPageReloadRecommended ? html`<li class="source-disclaimer">
          <devtools-icon name="warning"></devtools-icon>
          ${i18nString(UIStrings.reloadRecommendation)}</li>` : Lit.nothing}
      </ul>
    </div>`;
}
function renderInsight(insight, { renderer, disableAnimations, areReferenceDetailsOpen, highlightedCitationIndex, callbacks }, output) {
  return html`
        ${insight.validMarkdown ? html`<devtools-markdown-view
            .data=${{ tokens: insight.tokens, renderer, animationEnabled: !disableAnimations }}>
          </devtools-markdown-view>` : insight.explanation}
        ${insight.timedOut ? html`<p class="error-message">${i18nString(UIStrings.timedOut)}</p>` : Lit.nothing}
        ${insight.directCitationUrls.length > 0 || insight.relatedUrls.length > 0 ? html`
          <details
            class="references"
            ?open=${areReferenceDetailsOpen}
            jslog=${VisualLogging.expand("references").track({ click: true })}
            @toggle=${callbacks.onToggleReferenceDetails}
            @transitionend=${callbacks.onReferencesOpen}
          >
            <summary>${i18nString(UIStrings.references)}</summary>
            ${maybeRenderSources(insight.directCitationUrls, highlightedCitationIndex, callbacks.onCitationAnimationEnd, output)}
            ${maybeRenderRelatedContent(insight.relatedUrls, insight.directCitationUrls)}
          </details>
        ` : Lit.nothing}
        <details jslog=${VisualLogging.expand("sources").track({ click: true })}>
          <summary>${i18nString(UIStrings.inputData)}</summary>
          ${renderInsightSourcesList(insight.sources, insight.isPageReloadRecommended)}
        </details>
        <div class="buttons">
          ${renderSearchButton(callbacks.onSearch)}
        </div>`;
}
function renderError(message) {
  return html`<div class="error">${message}</div>`;
}
function renderConsentReminder(noLogging) {
  return html`
    <h3>Things to consider</h3>
    <div class="reminder-items">
      <div>
        <devtools-icon name="google" class="medium">
        </devtools-icon>
      </div>
      <div>The console message, associated stack trace, related source code, and the associated network headers are sent to Google to generate explanations. ${noLogging ? "The content you submit and that is generated by this feature will not be used to improve Google\u2019s AI models." : "This data may be seen by human reviewers to improve this feature. Avoid sharing sensitive or personal information."}
      </div>
      <div>
        <devtools-icon name="policy" class="medium">
        </devtools-icon>
      </div>
      <div>Use of this feature is subject to the <devtools-link
          href=${TERMS_OF_SERVICE_URL}
          class="link"
          jslogcontext="terms-of-service.console-insights">
        Google Terms of Service
        </devtools-link> and <devtools-link
          href=${PRIVACY_POLICY_URL}
          class="link"
          jslogcontext="privacy-policy.console-insights">
        Google Privacy Policy
        </devtools-link>
      </div>
      <div>
        <devtools-icon name="warning" class="medium">
        </devtools-icon>
      </div>
      <div>
        <devtools-link
          href=${CODE_SNIPPET_WARNING_URL}
          class="link"
          jslogcontext="code-snippets-explainer.console-insights"
        >Use generated code snippets with caution</devtools-link>
      </div>
    </div>`;
}
function renderSettingIsNotTrue(onEnableInsightsInSettingsLink) {
  const settingsLink = html`
    <button
      class="link" role="link"
      jslog=${VisualLogging.action("open-ai-settings").track({ click: true })}
      @click=${onEnableInsightsInSettingsLink}
    >${i18nString(UIStrings.settingsLink)}</button>`;
  return html`
    <div class="badge">
      <devtools-icon name="lightbulb-spark" class="medium">
      </devtools-icon>
    </div>
    <div>
      ${i18nTemplate2(UIStrings.turnOnInSettings, { PH1: settingsLink })} ${renderLearnMoreAboutInsights()}
    </div>`;
}
function renderNotLoggedIn() {
  return renderError(
    Root.Runtime.hostConfig.isOffTheRecord ? i18nString(UIStrings.notAvailableInIncognitoMode) : i18nString(UIStrings.notLoggedIn)
  );
}
function renderDisclaimer(noLogging, onDisclaimerSettingsLink) {
  return html`<span>
    AI tools may generate inaccurate info that doesn't represent Google's views. ${noLogging ? "The content you submit and that is generated by this feature will not be used to improve Google\u2019s AI models." : "Data sent to Google may be seen by human reviewers to improve this feature."} <button class="link" role="link" @click=${onDisclaimerSettingsLink}
              jslog=${VisualLogging.action("open-ai-settings").track({ click: true })}>
      Open settings
    </button> or <devtools-link href=${LEARN_MORE_URL}
        class="link" jslogcontext="learn-more">
      learn more
    </devtools-link>
  </span>`;
}
function renderDisclaimerFooter(noLogging, onDisclaimerSettingsLink) {
  return html`
    <div class="disclaimer">
      ${renderDisclaimer(noLogging, onDisclaimerSettingsLink)}
    </div>`;
}
function renderSignInFooter(onGoToSignIn) {
  if (Root.Runtime.hostConfig.isOffTheRecord) {
    return Lit.nothing;
  }
  return html`
    <div class="filler"></div>
    <div>
      <devtools-button
        @click=${onGoToSignIn}
        .variant=${Buttons.Button.Variant.PRIMARY}
        .jslogContext=${"update-settings"}
      >
        ${i18nString(UIStrings.signIn)}
      </devtools-button>
    </div>`;
}
function renderConsentReminderFooter(onReminderSettingsLink, onConsentReminderConfirmed) {
  return html`
    <div class="filler"></div>
    <div class="buttons">
      <devtools-button
        @click=${onReminderSettingsLink}
        .variant=${Buttons.Button.Variant.TONAL}
        .jslogContext=${"settings"}
        .title=${"Settings"}
      >
        Settings
      </devtools-button>
      <devtools-button
        class='continue-button'
        @click=${onConsentReminderConfirmed}
        .variant=${Buttons.Button.Variant.PRIMARY}
        .jslogContext=${"continue"}
        .title=${"continue"}
      >
        Continue
      </devtools-button>
    </div>`;
}
function renderInsightFooter(noLogging, selectedRating, callbacks) {
  return html`
  <div class="disclaimer">
    ${renderDisclaimer(noLogging, callbacks.onDisclaimerSettingsLink)}
  </div>
  <div class="filler"></div>
  <div class="rating">
    <devtools-button
      data-rating="true"
      .iconName=${"thumb-up"}
      .toggledIconName=${"thumb-up"}
      .variant=${Buttons.Button.Variant.ICON_TOGGLE}
      .size=${Buttons.Button.Size.SMALL}
      .toggleOnClick=${false}
      .toggleType=${Buttons.Button.ToggleType.PRIMARY}
      .disabled=${selectedRating !== void 0}
      .toggled=${selectedRating === true}
      .title=${i18nString(UIStrings.goodResponse)}
      .jslogContext=${"thumbs-up"}
      @click=${() => callbacks.onRating(true)}
    ></devtools-button>
    <devtools-button
      data-rating="false"
      .iconName=${"thumb-down"}
      .toggledIconName=${"thumb-down"}
      .variant=${Buttons.Button.Variant.ICON_TOGGLE}
      .size=${Buttons.Button.Size.SMALL}
      .toggleOnClick=${false}
      .toggleType=${Buttons.Button.ToggleType.PRIMARY}
      .disabled=${selectedRating !== void 0}
      .toggled=${selectedRating === false}
      .title=${i18nString(UIStrings.badResponse)}
      .jslogContext=${"thumbs-down"}
      @click=${() => callbacks.onRating(false)}
    ></devtools-button>
    <devtools-button
      .iconName=${"report"}
      .variant=${Buttons.Button.Variant.ICON}
      .size=${Buttons.Button.Size.SMALL}
      .title=${i18nString(UIStrings.report)}
      .jslogContext=${"report"}
      @click=${callbacks.onReport}
    ></devtools-button>
  </div>`;
}
function renderHeaderIcon() {
  return html`
    <div class="header-icon-container">
      <devtools-icon name="lightbulb-spark" class="large">
      </devtools-icon>
    </div>`;
}
function renderHeader({ headerText, showIcon = false, showSpinner = false, onClose }, headerRef) {
  return html`
    <header>
      ${showIcon ? renderHeaderIcon() : Lit.nothing}
      <div class="filler">
        <h2 tabindex="-1" ${Directives.ref(headerRef)}>
          ${headerText}
        </h2>
        ${showSpinner ? html`<devtools-spinner></devtools-spinner>` : Lit.nothing}
      </div>
      <div class="close-button">
        <devtools-button
          .iconName=${"cross"}
          .variant=${Buttons.Button.Variant.ICON}
          .size=${Buttons.Button.Size.SMALL}
          .title=${i18nString(UIStrings.closeInsight)}
          jslog=${VisualLogging.close().track({ click: true })}
          @click=${onClose}
        ></devtools-button>
      </div>
    </header>
  `;
}
var DEFAULT_VIEW = (input, output, target) => {
  const { state, noLogging, callbacks } = input;
  const { onClose, onDisclaimerSettingsLink } = callbacks;
  const jslog = `${VisualLogging.section(state.type).track({ resize: true })}`;
  let header = Lit.nothing;
  let main = Lit.nothing;
  const mainClasses = {};
  let footer;
  switch (state.type) {
    case "loading" /* LOADING */:
      header = renderHeader({ headerText: i18nString(UIStrings.generating), onClose }, output.headerRef);
      main = renderLoading();
      break;
    case "insight" /* INSIGHT */:
      header = renderHeader(
        { headerText: i18nString(UIStrings.insight), onClose, showSpinner: !state.completed },
        output.headerRef
      );
      main = renderInsight(state, input, output);
      footer = renderInsightFooter(noLogging, input.selectedRating, callbacks);
      break;
    case "error" /* ERROR */:
      header = renderHeader({ headerText: i18nString(UIStrings.error), onClose }, output.headerRef);
      main = state.validationUrl ? renderError(i18nTemplate2(UIStrings.validationRequiredError, {
        PH1: html`<devtools-link
          href=${state.validationUrl}
          class="link"
          jslogcontext="verify-account"
        >${i18nString(UIStrings.verifyAccount)}</devtools-link>`
      })) : renderError(i18nString(UIStrings.errorBody));
      footer = renderDisclaimerFooter(noLogging, onDisclaimerSettingsLink);
      break;
    case "consent-reminder" /* CONSENT_REMINDER */:
      header = renderHeader({ headerText: "Understand console messages with AI", onClose, showIcon: true }, output.headerRef);
      mainClasses["reminder-container"] = true;
      main = renderConsentReminder(noLogging);
      footer = renderConsentReminderFooter(callbacks.onReminderSettingsLink, callbacks.onConsentReminderConfirmed);
      break;
    case "setting-is-not-true" /* SETTING_IS_NOT_TRUE */:
      mainClasses["opt-in-teaser"] = true;
      main = renderSettingIsNotTrue(callbacks.onEnableInsightsInSettingsLink);
      break;
    case "not-logged-in" /* NOT_LOGGED_IN */:
    case "sync-is-paused" /* SYNC_IS_PAUSED */:
      header = renderHeader({ headerText: i18nString(UIStrings.signInToUse), onClose }, output.headerRef);
      main = renderNotLoggedIn();
      footer = renderSignInFooter(callbacks.onGoToSignIn);
      break;
    case "offline" /* OFFLINE */:
      header = renderHeader({ headerText: i18nString(UIStrings.offlineHeader), onClose }, output.headerRef);
      main = renderError(i18nString(UIStrings.offline));
      footer = renderDisclaimerFooter(noLogging, onDisclaimerSettingsLink);
      break;
  }
  render(html`
    <style>${consoleInsight_css_default}</style>
    <div
      class=${Directives.classMap({ wrapper: true, closing: input.closing })}
      jslog=${VisualLogging.pane("console-insights").track({ resize: true })}
      @animationend=${callbacks.onAnimationEnd}
      @keydown=${blockPropagation}
      @keyup=${blockPropagation}
      @keypress=${blockPropagation}
      @click=${blockPropagation}
    >
      <div class="animation-wrapper">
        ${header}
        <main jslog=${jslog} class=${Directives.classMap(mainClasses)}>
          ${main}
        </main>
        ${footer ? html`<footer jslog=${VisualLogging.section("footer")}>
          ${footer}
        </footer>` : Lit.nothing}
      </div>
    </div>
  `, target);
};
var ConsoleInsight = class _ConsoleInsight extends UI.Widget.Widget {
  static async create(promptBuilder, aidaClient) {
    const aidaPreconditions = Host.AidaClient.HostConfigTracker.instance().aidaAvailability ?? await Host.AidaClient.AidaClient.checkAccessPreconditions();
    return html`<devtools-widget class="devtools-console-insight" ${widget((element) => new _ConsoleInsight(promptBuilder, aidaClient, aidaPreconditions, element))}>
    </devtools-widget>`;
  }
  disableAnimations = false;
  #view;
  #promptBuilder;
  #aidaClient;
  #renderer;
  // Main state.
  #state;
  #headerRef = Directives.createRef();
  #citationLinks = [];
  #highlightedCitationIndex = -1;
  // -1 for no highlight, 0-based index otherwise
  #areReferenceDetailsOpen = false;
  #stateChanging = false;
  #closing = false;
  // Rating sub-form state.
  #selectedRating;
  #consoleInsightsEnabledSetting;
  #aidaPreconditions;
  #boundOnAidaAvailabilityChange;
  #marked;
  constructor(promptBuilder, aidaClient, aidaPreconditions, element, view = DEFAULT_VIEW) {
    super(element);
    this.#view = view;
    this.#promptBuilder = promptBuilder;
    this.#aidaClient = aidaClient;
    this.#aidaPreconditions = aidaPreconditions;
    this.#consoleInsightsEnabledSetting = this.#getConsoleInsightsEnabledSetting();
    this.#renderer = new MarkdownView.MarkdownView.MarkdownInsightRenderer(this.#citationClickHandler.bind(this));
    this.#marked = new Marked.Marked.Marked({ extensions: [markedExtension] });
    this.#state = this.#getStateFromAidaAvailability();
    this.#boundOnAidaAvailabilityChange = this.#onAidaAvailabilityChange.bind(this);
    this.requestUpdate();
  }
  #citationClickHandler(index) {
    if (this.#state.type !== "insight" /* INSIGHT */) {
      return;
    }
    const areDetailsAlreadyExpanded = this.#areReferenceDetailsOpen;
    this.#areReferenceDetailsOpen = true;
    this.#highlightedCitationIndex = index - 1;
    this.requestUpdate();
    if (areDetailsAlreadyExpanded) {
      this.#scrollToHighlightedCitation();
    }
  }
  #scrollToHighlightedCitation() {
    const highlightedElement = this.#citationLinks[this.#highlightedCitationIndex];
    if (highlightedElement) {
      highlightedElement.scrollIntoView({ behavior: "auto" });
      highlightedElement.focus();
    }
  }
  #getStateFromAidaAvailability() {
    switch (this.#aidaPreconditions) {
      case Host.AidaClient.AidaAccessPreconditions.AVAILABLE: {
        const skipReminder = Common.Settings.Settings.instance().createSetting("console-insights-skip-reminder", false, Common.Settings.SettingStorageType.SESSION).get();
        return {
          type: "loading" /* LOADING */,
          consentOnboardingCompleted: this.#getOnboardingCompletedSetting().get() || skipReminder
        };
      }
      case Host.AidaClient.AidaAccessPreconditions.NO_ACCOUNT_EMAIL:
        return {
          type: "not-logged-in" /* NOT_LOGGED_IN */
        };
      case Host.AidaClient.AidaAccessPreconditions.SYNC_IS_PAUSED:
        return {
          type: "sync-is-paused" /* SYNC_IS_PAUSED */
        };
      case Host.AidaClient.AidaAccessPreconditions.NO_INTERNET:
        return {
          type: "offline" /* OFFLINE */
        };
    }
  }
  // off -> entrypoints are shown, and point to the AI setting panel where the setting can be turned on
  // on -> entrypoints are shown, and console insights can be generated
  #getConsoleInsightsEnabledSetting() {
    return new AiAssistanceModel.AiSetting.AiSetting(
      AiAssistanceModel.AiUtils.consoleInsightsEnabledSettingDescriptor,
      Host.AidaClient.HostConfigTracker.instance(),
      Common.Settings.Settings.instance()
    );
  }
  // off -> consent reminder is shown, unless the 'console-insights-enabled'-setting has been enabled in the current DevTools session
  // on -> no consent reminder shown
  #getOnboardingCompletedSetting() {
    return Common.Settings.Settings.instance().createLocalSetting("console-insights-onboarding-finished", false);
  }
  wasShown() {
    super.wasShown();
    this.focus();
    this.#consoleInsightsEnabledSetting.addEventListener(
      AiAssistanceModel.AiSetting.Events.CHANGED,
      this.#onConsoleInsightsSettingChanged,
      this
    );
    const blockedByAge = Root.Runtime.hostConfig.aidaAvailability?.blockedByAge === true;
    if (this.#state.type === "loading" /* LOADING */ && this.#consoleInsightsEnabledSetting?.getIfNotDisabled() === true && !blockedByAge && this.#state.consentOnboardingCompleted) {
      Host.userMetrics.actionTaken(Host.UserMetrics.Action.GeneratingInsightWithoutDisclaimer);
    }
    Host.AidaClient.HostConfigTracker.instance().addEventListener(
      Host.AidaClient.Events.AIDA_AVAILABILITY_CHANGED,
      this.#boundOnAidaAvailabilityChange
    );
    const initialAvailability = Host.AidaClient.HostConfigTracker.instance().aidaAvailability;
    if (initialAvailability !== void 0) {
      this.#updateAidaAvailability(initialAvailability);
    }
    if (this.#state.type !== "insight" /* INSIGHT */ && this.#state.type !== "error" /* ERROR */) {
      this.#state = this.#getStateFromAidaAvailability();
    }
    void this.#generateInsightIfNeeded();
  }
  willHide() {
    super.willHide();
    this.#consoleInsightsEnabledSetting.removeEventListener(
      AiAssistanceModel.AiSetting.Events.CHANGED,
      this.#onConsoleInsightsSettingChanged,
      this
    );
    Host.AidaClient.HostConfigTracker.instance().removeEventListener(
      Host.AidaClient.Events.AIDA_AVAILABILITY_CHANGED,
      this.#boundOnAidaAvailabilityChange
    );
  }
  #updateAidaAvailability(aidaAvailability) {
    if (aidaAvailability !== this.#aidaPreconditions) {
      this.#aidaPreconditions = aidaAvailability;
      this.#state = this.#getStateFromAidaAvailability();
      void this.#generateInsightIfNeeded();
    }
  }
  #onAidaAvailabilityChange(ev) {
    this.#updateAidaAvailability(ev.data);
  }
  #onConsoleInsightsSettingChanged() {
    if (this.#consoleInsightsEnabledSetting?.getIfNotDisabled() === true) {
      this.#getOnboardingCompletedSetting().set(true);
    }
    if (this.#state.type === "setting-is-not-true" /* SETTING_IS_NOT_TRUE */ && this.#consoleInsightsEnabledSetting?.getIfNotDisabled() === true) {
      this.#transitionTo({
        type: "loading" /* LOADING */,
        consentOnboardingCompleted: true
      });
      Host.userMetrics.actionTaken(Host.UserMetrics.Action.InsightsOptInTeaserConfirmedInSettings);
      void this.#generateInsightIfNeeded();
    }
    if (this.#state.type === "consent-reminder" /* CONSENT_REMINDER */ && this.#consoleInsightsEnabledSetting?.getIfNotDisabled() === false) {
      this.#transitionTo({
        type: "loading" /* LOADING */,
        consentOnboardingCompleted: false
      });
      Host.userMetrics.actionTaken(Host.UserMetrics.Action.InsightsReminderTeaserAbortedInSettings);
      void this.#generateInsightIfNeeded();
    }
  }
  #transitionTo(newState) {
    this.#stateChanging = this.#state.type !== newState.type;
    this.#state = newState;
    this.requestUpdate();
  }
  async #generateInsightIfNeeded() {
    if (this.#state.type !== "loading" /* LOADING */) {
      return;
    }
    const blockedByAge = Root.Runtime.hostConfig.aidaAvailability?.blockedByAge === true;
    if (this.#consoleInsightsEnabledSetting?.getIfNotDisabled() !== true || blockedByAge) {
      this.#transitionTo({
        type: "setting-is-not-true" /* SETTING_IS_NOT_TRUE */
      });
      Host.userMetrics.actionTaken(Host.UserMetrics.Action.InsightsOptInTeaserShown);
      return;
    }
    if (!this.#state.consentOnboardingCompleted) {
      const { sources, isPageReloadRecommended } = await this.#promptBuilder.buildPrompt();
      this.#transitionTo({
        type: "consent-reminder" /* CONSENT_REMINDER */,
        sources,
        isPageReloadRecommended
      });
      Host.userMetrics.actionTaken(Host.UserMetrics.Action.InsightsReminderTeaserShown);
      return;
    }
    await this.#generateInsight();
  }
  #onClose() {
    if (this.#state.type === "consent-reminder" /* CONSENT_REMINDER */) {
      Host.userMetrics.actionTaken(Host.UserMetrics.Action.InsightsReminderTeaserCanceled);
    }
    this.#closing = true;
    this.requestUpdate();
  }
  #onAnimationEnd() {
    if (this.#closing) {
      this.contentElement.dispatchEvent(new CloseEvent());
      return;
    }
    if (this.#stateChanging) {
      this.#headerRef.value?.focus();
    }
  }
  #onCitationAnimationEnd() {
    if (this.#highlightedCitationIndex !== -1) {
      this.#highlightedCitationIndex = -1;
      this.requestUpdate();
    }
  }
  #onRating(isPositive) {
    if (this.#state.type !== "insight" /* INSIGHT */) {
      throw new Error("Unexpected state");
    }
    if (this.#state.metadata?.rpcGlobalId === void 0) {
      throw new Error("RPC Id not in metadata");
    }
    if (this.#selectedRating !== void 0) {
      return;
    }
    this.#selectedRating = isPositive;
    this.requestUpdate();
    if (this.#selectedRating) {
      Host.userMetrics.actionTaken(Host.UserMetrics.Action.InsightRatedPositive);
    } else {
      Host.userMetrics.actionTaken(Host.UserMetrics.Action.InsightRatedNegative);
    }
    const disallowLogging = Root.Runtime.hostConfig.aidaAvailability?.disallowLogging ?? true;
    return this.#aidaClient.registerClientEvent({
      corresponding_aida_rpc_global_id: this.#state.metadata.rpcGlobalId,
      disable_user_content_logging: disallowLogging,
      do_conversation_client_event: {
        user_feedback: {
          sentiment: this.#selectedRating ? Host.AidaClient.Rating.POSITIVE : Host.AidaClient.Rating.NEGATIVE
        }
      }
    });
  }
  #onReport() {
    Host.InspectorFrontendHost.InspectorFrontendHostInstance.openInNewTab(
      AiAssistanceModel.AiUtils.REPORT_LEGAL_ISSUE_URL
    );
  }
  #onSearch() {
    const query = this.#promptBuilder.getSearchQuery();
    Host.InspectorFrontendHost.InspectorFrontendHostInstance.openSearchResultsInNewTab(query);
  }
  async #onConsentReminderConfirmed() {
    this.#getOnboardingCompletedSetting().set(true);
    this.#transitionTo({
      type: "loading" /* LOADING */,
      consentOnboardingCompleted: true
    });
    Host.userMetrics.actionTaken(Host.UserMetrics.Action.InsightsReminderTeaserConfirmed);
    await this.#generateInsight();
  }
  /**
   * Injects numbered `[^1]`, `[^2]` footnote markers into the explanation text
   * for HTTP(S) `WORLD_FACTS` citations and returns the ordered URLs.
   */
  #insertCitations(explanation, metadata) {
    const directCitationUrls = [];
    if (!metadata.factualityMetadata?.facts.length || !metadata.attributionMetadata) {
      return { explanationWithCitations: explanation, directCitationUrls };
    }
    const { attributionMetadata } = metadata;
    const sortedCitations = attributionMetadata.citations.filter((citation) => citation.sourceType === Host.AidaClient.CitationSourceType.WORLD_FACTS && Boolean(citation.uri && this.#renderer.sanitizeUrl(citation.uri))).sort((a, b) => (b.endIndex || 0) - (a.endIndex || 0));
    let explanationWithCitations = explanation;
    for (const [index, citation] of sortedCitations.entries()) {
      const myRegex = /[.,:;!?]*\s/g;
      myRegex.lastIndex = citation.endIndex || 0;
      const result = myRegex.exec(explanationWithCitations);
      if (result && citation.uri) {
        explanationWithCitations = explanationWithCitations.slice(0, result.index) + `[^${sortedCitations.length - index}]` + explanationWithCitations.slice(result.index);
        directCitationUrls.push(citation.uri);
      }
    }
    directCitationUrls.reverse();
    return { explanationWithCitations, directCitationUrls };
  }
  #modifyTokensToHandleCitationsInCode(tokens) {
    for (const token of tokens) {
      if (token.type === "code") {
        const matches = token.text.match(/\[\^\d+\]/g);
        token.text = token.text.replace(/\[\^\d+\]/g, "");
        if (matches?.length) {
          const citations = matches.map((match) => {
            const index = parseInt(match.slice(2, -1), 10);
            return {
              index,
              clickHandler: this.#citationClickHandler.bind(this, index)
            };
          });
          token.citations = citations;
        }
      }
    }
  }
  /**
   * Collects HTTP(S) reference URLs not already cited inline in the explanation:
   * Search RAG web sources (`factualityMetadata.facts`) and open-source code
   * recitation sources (`TRAINING_DATA` citations, falling back to the cited
   * GitHub repository when `citation.uri` is missing or non-HTTP(S)).
   */
  #deriveRelatedUrls(directCitationUrls, metadata) {
    if (!metadata.factualityMetadata?.facts.length) {
      return [];
    }
    const seen = new Set(directCitationUrls);
    const relatedUrls = [];
    const addIfValid = (maybeUrl) => {
      if (!maybeUrl || !this.#renderer.sanitizeUrl(maybeUrl)) {
        return false;
      }
      if (!seen.has(maybeUrl)) {
        seen.add(maybeUrl);
        relatedUrls.push(maybeUrl);
      }
      return true;
    };
    for (const fact of metadata.factualityMetadata.facts) {
      addIfValid(fact.sourceUri);
    }
    for (const citation of metadata.attributionMetadata?.citations ?? []) {
      if (citation.sourceType === Host.AidaClient.CitationSourceType.TRAINING_DATA && !addIfValid(citation.uri) && citation.repository) {
        addIfValid(`https://www.github.com/${citation.repository}`);
      }
    }
    return relatedUrls;
  }
  async #generateInsight() {
    try {
      for await (const { sources, isPageReloadRecommended, explanation, metadata, completed } of this.#getInsight()) {
        const { explanationWithCitations, directCitationUrls } = this.#insertCitations(explanation, metadata);
        const relatedUrls = this.#deriveRelatedUrls(directCitationUrls, metadata);
        const tokens = this.#validateMarkdown(explanationWithCitations);
        const valid = tokens !== false;
        if (valid) {
          this.#modifyTokensToHandleCitationsInCode(tokens);
        }
        this.#transitionTo({
          type: "insight" /* INSIGHT */,
          tokens: valid ? tokens : [],
          validMarkdown: valid,
          explanation,
          sources,
          metadata,
          isPageReloadRecommended,
          completed,
          directCitationUrls,
          relatedUrls
        });
      }
      Host.userMetrics.actionTaken(Host.UserMetrics.Action.InsightGenerated);
    } catch (err) {
      console.error("[ConsoleInsight] Error in #generateInsight:", err);
      Host.userMetrics.actionTaken(Host.UserMetrics.Action.InsightErrored);
      if (err.message === "doAidaConversation timed out" && this.#state.type === "insight" /* INSIGHT */) {
        this.#state.timedOut = true;
        this.#transitionTo({ ...this.#state, completed: true, timedOut: true });
      } else {
        this.#transitionTo({
          type: "error" /* ERROR */,
          error: err.message,
          ...err instanceof Host.AidaClient.AidaValidationRequiredError ? { validationUrl: err.validationUrl } : {}
        });
      }
    }
  }
  /**
   * Validates the markdown by trying to render it.
   */
  #validateMarkdown(text) {
    try {
      const tokens = this.#marked.lexer(text);
      for (const token of tokens) {
        this.#renderer.renderToken(token);
      }
      return tokens;
    } catch {
      Host.userMetrics.actionTaken(Host.UserMetrics.Action.InsightErroredMarkdown);
      return false;
    }
  }
  async *#getInsight() {
    const { prompt, sources, isPageReloadRecommended } = await this.#promptBuilder.buildPrompt();
    try {
      for await (const response of this.#aidaClient.doConversation(
        Host.AidaClient.AidaClient.buildConsoleInsightsRequest(prompt)
      )) {
        yield { sources, isPageReloadRecommended, ...response };
      }
    } catch (err) {
      if (err instanceof Host.AidaClient.AidaPermissionDeniedError || err.message === "Server responded: permission denied") {
        Host.userMetrics.actionTaken(Host.UserMetrics.Action.InsightErroredPermissionDenied);
      } else if (err.message.startsWith("Cannot send request:")) {
        Host.userMetrics.actionTaken(Host.UserMetrics.Action.InsightErroredCannotSend);
      } else if (err.message.startsWith("Request failed:")) {
        Host.userMetrics.actionTaken(Host.UserMetrics.Action.InsightErroredRequestFailed);
      } else if (err.message.startsWith("Cannot parse chunk:")) {
        Host.userMetrics.actionTaken(Host.UserMetrics.Action.InsightErroredCannotParseChunk);
      } else if (err.message === "Unknown chunk result") {
        Host.userMetrics.actionTaken(Host.UserMetrics.Action.InsightErroredUnknownChunk);
      } else if (err.message.startsWith("Server responded:")) {
        Host.userMetrics.actionTaken(Host.UserMetrics.Action.InsightErroredApi);
      } else {
        Host.userMetrics.actionTaken(Host.UserMetrics.Action.InsightErroredOther);
      }
      throw err;
    }
  }
  #onGoToSignIn() {
    Host.InspectorFrontendHost.InspectorFrontendHostInstance.openInNewTab(SIGN_IN_URL);
  }
  #onToggleReferenceDetails(event) {
    const detailsElement = event.target;
    if (detailsElement) {
      this.#areReferenceDetailsOpen = detailsElement.open;
      if (!detailsElement.open) {
        this.#highlightedCitationIndex = -1;
      }
      this.requestUpdate();
    }
  }
  #onDisclaimerSettingsLink() {
    void UI.ViewManager.ViewManager.instance().showView("chrome-ai");
  }
  #onReminderSettingsLink() {
    Host.userMetrics.actionTaken(Host.UserMetrics.Action.InsightsReminderTeaserSettingsLinkClicked);
    void UI.ViewManager.ViewManager.instance().showView("chrome-ai");
  }
  #onEnableInsightsInSettingsLink() {
    Host.userMetrics.actionTaken(Host.UserMetrics.Action.InsightsOptInTeaserSettingsLinkClicked);
    void UI.ViewManager.ViewManager.instance().showView("chrome-ai");
  }
  performUpdate() {
    const input = {
      state: this.#state,
      closing: this.#closing,
      disableAnimations: this.disableAnimations,
      renderer: this.#renderer,
      citationClickHandler: this.#citationClickHandler.bind(this),
      selectedRating: this.#selectedRating,
      noLogging: Root.Runtime.hostConfig.aidaAvailability?.enterprisePolicyValue === Root.Runtime.GenAiEnterprisePolicyValue.ALLOW_WITHOUT_LOGGING,
      areReferenceDetailsOpen: this.#areReferenceDetailsOpen,
      highlightedCitationIndex: this.#highlightedCitationIndex,
      callbacks: {
        onClose: this.#onClose.bind(this),
        onAnimationEnd: this.#onAnimationEnd.bind(this),
        onCitationAnimationEnd: this.#onCitationAnimationEnd.bind(this),
        onSearch: this.#onSearch.bind(this),
        onRating: this.#onRating.bind(this),
        onReport: this.#onReport.bind(this),
        onGoToSignIn: this.#onGoToSignIn.bind(this),
        onConsentReminderConfirmed: this.#onConsentReminderConfirmed.bind(this),
        onToggleReferenceDetails: this.#onToggleReferenceDetails.bind(this),
        onDisclaimerSettingsLink: this.#onDisclaimerSettingsLink.bind(this),
        onReminderSettingsLink: this.#onReminderSettingsLink.bind(this),
        onEnableInsightsInSettingsLink: this.#onEnableInsightsInSettingsLink.bind(this),
        onReferencesOpen: this.#scrollToHighlightedCitation.bind(this)
      }
    };
    const output = {
      headerRef: this.#headerRef,
      citationLinks: []
    };
    this.#view(input, output, this.contentElement);
    this.#citationLinks = output.citationLinks;
  }
};

// ../../front_end/panels/explain/ActionDelegate.ts
import * as Host2 from "../../core/host/host.js";
import * as Console2 from "../console/console.js";
var ActionDelegate = class {
  handleAction(context, actionId) {
    switch (actionId) {
      case "explain.console-message.context":
      case "explain.console-message.context.error":
      case "explain.console-message.context.warning":
      case "explain.console-message.context.other":
      case "explain.console-message.teaser":
      case "explain.console-message.hover": {
        const consoleViewMessage = context.flavor(Console2.ConsoleViewMessage.ConsoleViewMessage);
        if (consoleViewMessage) {
          if (actionId.startsWith("explain.console-message.context")) {
            Host2.userMetrics.actionTaken(Host2.UserMetrics.Action.InsightRequestedViaContextMenu);
          } else if (actionId === "explain.console-message.teaser") {
            Host2.userMetrics.actionTaken(Host2.UserMetrics.Action.InsightRequestedViaTeaser);
          } else if (actionId === "explain.console-message.hover") {
            Host2.userMetrics.actionTaken(Host2.UserMetrics.Action.InsightRequestedViaHoverButton);
          }
          const promptBuilder = new Console2.PromptBuilder.PromptBuilder(consoleViewMessage);
          const aidaClient = new Host2.AidaClient.AidaClient();
          void ConsoleInsight.create(promptBuilder, aidaClient).then((insight) => {
            consoleViewMessage.setInsight(insight);
          });
          return true;
        }
        return false;
      }
    }
    return false;
  }
};
export {
  ActionDelegate,
  CloseEvent,
  ConsoleInsight,
  DEFAULT_VIEW,
  State
};
//# sourceMappingURL=explain.js.map

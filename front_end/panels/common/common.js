var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// ../../front_end/panels/common/GdpSignUpDialog.ts
import "../../ui/components/switch/switch.js";
import "../../ui/kit/kit.js";
import * as Common from "../../core/common/common.js";
import * as Host from "../../core/host/host.js";
import * as i18n from "../../core/i18n/i18n.js";
import * as Badges from "../../models/badges/badges.js";
import * as Buttons from "../../ui/components/buttons/buttons.js";
import * as Snackbars from "../../ui/components/snackbars/snackbars.js";
import * as Geometry from "../../ui/geometry/geometry.js";
import * as UIHelpers from "../../ui/helpers/helpers.js";
import * as uiI18n from "../../ui/i18n/i18n.js";
import * as UI from "../../ui/legacy/legacy.js";
import { html, render } from "../../ui/lit/lit.js";

// gen/front_end/panels/common/gdpSignUpDialog.css.js
var gdpSignUpDialog_css_default = `/*
 * Copyright 2025 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
    :scope {
        width: 100%;
        box-shadow: none;
        padding: var(--sys-size-8);
    }

    .gdp-sign-up-dialog-header {
        background-image: var(--image-file-gdp-logo-light);
        height: var(--sys-size-9);
        background-repeat: no-repeat;
        background-size: contain;
        margin: 0;

        &:focus-visible {
            outline: var(--sys-size-2) solid var(--sys-color-state-focus-ring);
        }
    }

    :host-context(.theme-with-dark-background) & .gdp-sign-up-dialog-header {
        background-image: var(--image-file-gdp-logo-dark);
    }

    .main-content {
        display: flex;
        flex-direction: column;
        margin: var(--sys-size-6) 0;
        gap: var(--sys-size-3);
    }

    .section {
        display: flex;
        gap: var(--sys-size-6);
        padding: var(--sys-size-6) var(--sys-size-8) var(--sys-size-6) var(--sys-size-6);
        background-color: var(--sys-color-surface4);
        align-self: stretch;
    }

    .icon-container {
        flex-shrink: 0;
    }

    .section:first-child {
        border-top-left-radius: var(--sys-shape-corner-medium-small);
        border-top-right-radius: var(--sys-shape-corner-medium-small);
    }

    .section:last-child {
        border-bottom-left-radius: var(--sys-shape-corner-medium-small);
        border-bottom-right-radius: var(--sys-shape-corner-medium-small);
    }

    .section .icon-container devtools-icon {
        width: var(--sys-size-8);
        height: var(--sys-size-8);
    }

    .text-container {
        display: flex;
        flex-direction: column;
    }

    .section-title {
        margin: 0;
        font: var(--sys-typescale-body4-medium);
        color: var(--sys-color-on-surface);
    }

    .section-text {
        font: var(--sys-typescale-body4-regular);
        color: var(--sys-color-on-surface-subtle);
        line-height: var(--sys-typescale-body3-5-line-height);
    }

    .switch-container {
        display: flex;
        align-items: center;
        flex-shrink: 0;
    }

    .buttons {
        display: flex;
        justify-content: space-between;
        align-items: center;
    }

    .right-buttons {
        display: flex;
        gap: var(--sys-size-5);
    }
}

/*# sourceURL=${import.meta.resolve("./gdpSignUpDialog.css")} */`;

// ../../front_end/panels/common/GdpSignUpDialog.ts
var UIStrings = {
  /**
   * @description ARIA label for the Google Developer Program sign up dialog.
   */
  gdpDialogAriaLabel: "Google Developer Program sign up dialog",
  /**
   * @description Button text for canceling Google Developer Program sign up.
   */
  cancel: "Cancel",
  /**
   * @description Button text for confirming Google Developer Program sign up.
   */
  signUp: "Sign up",
  /**
   * @description Title for the first section of the Google Developer Program sign up dialog.
   */
  designedForSuccess: "Designed for your success",
  /**
   * @description Body for the first section of the Google Developer Program sign up dialog.
   */
  designedForSuccessBody: "Grow your skills, build with AI, and earn badges you can showcase in your developer profile",
  /**
   * @description Title for the second section of the Google Developer Program sign up dialog.
   */
  keepUpdated: "Keep me updated",
  /**
   * @description Body for the second section of the Google Developer Program sign up dialog.
   */
  keepUpdatedBody: "The latest DevTools features, event invites, and tailored insights land directly in your inbox",
  /**
   * @description Title for the third section of the Google Developer Program sign up dialog.
   */
  tailorProfile: "Tailor your profile",
  /**
   * @description Body for the third section of the Google Developer Program sign up dialog.
   */
  tailorProfileBody: "The name on your Google account and your interests will be used in your Google Developer Profile. Your name may appear where you contribute and can be changed at any time.",
  /**
   * @description Disclaimer text for tailoring profile in the Google Developer Program sign up dialog.
   * @example {Content Policy} PH1
   * @example {Terms of Service} PH2
   * @example {Privacy Policy} PH3
   */
  tailorProfileBodyDisclaimer: "By creating a Developer Profile, you agree to the\xA0{PH1}. Google\u2019s\xA0{PH2}\xA0and\xA0{PH3}\xA0apply to your use of this service.",
  /**
   * @description Button text for learning more about the Google Developer Program.
   */
  learnMore: "Learn more",
  /**
   * @description Accessible text for learning more about the Google Developer Program.
   */
  learnMoreAccessibleText: "Learn more about the Google Developer Program",
  /**
   * @description Link text for Content Policy.
   */
  contentPolicy: "Content Policy",
  /**
   * @description Link text for Terms of Service.
   */
  termsOfService: "Terms of Service",
  /**
   * @description Link text for Privacy Policy.
   */
  privacyPolicy: "Privacy Policy",
  /**
   * @description Error message shown in a snackbar when Google Developer Profile creation fails.
   */
  signUpFailed: "Your Google Developer Profile couldn\u2019t be created. Please try again later."
};
var str_ = i18n.i18n.registerUIStrings("panels/common/GdpSignUpDialog.ts", UIStrings);
var i18nString = i18n.i18n.getLocalizedString.bind(void 0, str_);
var TERMS_OF_SERVICE_URL = "https://policies.google.com/terms";
var PRIVACY_POLICY_URL = "https://policies.google.com/privacy";
var CONTENT_POLICY_URL = "https://developers.google.com/profile/content-policy";
var GDP_PROGRAM_URL = "https://developers.google.com/program";
var DEFAULT_VIEW = (input, _output, target) => {
  render(
    html`
      <style>${gdpSignUpDialog_css_default}</style>
      <div class="gdp-sign-up-dialog-header" role="img" aria-label="Google Developer Program"></div>
      <div class="main-content">
        <div class="section">
          <div class="icon-container">
            <devtools-icon name="trophy"></devtools-icon>
          </div>
          <div class="text-container">
            <h2 class="section-title">${i18nString(UIStrings.designedForSuccess)}</h2>
            <div class="section-text">${i18nString(UIStrings.designedForSuccessBody)}</div>
          </div>
        </div>
        <div class="section">
          <div class="icon-container">
            <devtools-icon name="mark-email-unread"></devtools-icon>
          </div>
          <div class="text-container">
            <h2 class="section-title">${i18nString(UIStrings.keepUpdated)}</h2>
            <div class="section-text">${i18nString(UIStrings.keepUpdatedBody)}</div>
          </div>
          <div class="switch-container">
            <devtools-switch
            .checked=${input.keepMeUpdated}
            .jslogContext=${"keep-me-updated"}
            .label=${i18nString(UIStrings.keepUpdated)}
            @switchchange=${(e) => input.onKeepMeUpdatedChange(e.checked)}
          >
            </devtools-switch>
          </div>
          </div>
        <div class="section">
          <div class="icon-container">
            <devtools-icon name="google"></devtools-icon>
          </div>
          <div class="text-container">
            <h2 class="section-title">${i18nString(UIStrings.tailorProfile)}</h2>
            <div class="section-text">
              <div>${i18nString(UIStrings.tailorProfileBody)}</div><br/>
              <div>${uiI18n.getFormatLocalizedStringTemplate(str_, UIStrings.tailorProfileBodyDisclaimer, {
      PH1: html`<devtools-link href=${CONTENT_POLICY_URL} class="link" jslogcontext="content-policy">${i18nString(UIStrings.contentPolicy)}</devtools-link>`,
      PH2: html`<devtools-link href=${TERMS_OF_SERVICE_URL} class="link" jslogcontext="terms-of-service">${i18nString(UIStrings.termsOfService)}</devtools-link>`,
      PH3: html`<devtools-link href=${PRIVACY_POLICY_URL} class="link" jslogcontext="privacy-policy">${i18nString(UIStrings.privacyPolicy)}</devtools-link>`
    })}</div>
            </div>
          </div>
        </div>
      </div>
      <div class="buttons">
        <devtools-button
          aria-label=${i18nString(UIStrings.learnMoreAccessibleText)}
          .title=${i18nString(UIStrings.learnMoreAccessibleText)}
          .variant=${Buttons.Button.Variant.OUTLINED}
          .jslogContext=${"learn-more"}
          @click=${() => UIHelpers.openInNewTab(GDP_PROGRAM_URL)}>${i18nString(UIStrings.learnMore)}</devtools-button>
        <div class="right-buttons">
          <devtools-button
            .variant=${Buttons.Button.Variant.TONAL}
            .jslogContext=${"cancel"}
            @click=${input.onCancelClick}>${i18nString(UIStrings.cancel)}</devtools-button>
          <devtools-button
            .variant=${Buttons.Button.Variant.PRIMARY}
            .jslogContext=${"sign-up"}
            .spinner=${input.isSigningUp}
            .disabled=${input.isSigningUp}
            @click=${input.onSignUpClick}>${i18nString(UIStrings.signUp)}</devtools-button>
        </div>
      </div>
    `,
    target
  );
};
var GdpSignUpDialog = class _GdpSignUpDialog extends UI.Widget.VBox {
  #view;
  #dialog;
  #keepMeUpdated = false;
  #isSigningUp = false;
  #onSuccess;
  #onCancel;
  constructor(options, view) {
    super();
    this.#dialog = options.dialog;
    this.#onSuccess = options.onSuccess;
    this.#onCancel = options.onCancel;
    this.#view = view ?? DEFAULT_VIEW;
    this.requestUpdate();
  }
  async #onSignUpClick() {
    this.#isSigningUp = true;
    this.requestUpdate();
    const syncInfo = await new Promise(
      (resolve) => Host.InspectorFrontendHost.InspectorFrontendHostInstance.getSyncInformation(resolve)
    );
    const user = syncInfo.accountFullName ?? "";
    const emailPreference = this.#keepMeUpdated ? Host.GdpClient.EmailPreference.ENABLED : Host.GdpClient.EmailPreference.DISABLED;
    const result = await Host.GdpClient.GdpClient.instance().createProfile({ user, emailPreference });
    if (result) {
      Common.Settings.Settings.instance().resolve(Badges.receiveGdpBadgesSettingDescriptor).set(true);
      await Badges.UserBadges.instance().initialize();
      Badges.UserBadges.instance().recordAction(Badges.BadgeAction.GDP_SIGN_UP_COMPLETE);
      this.#onSuccess?.();
      this.#dialog.hide();
    } else {
      Snackbars.Snackbar.Snackbar.show({ message: i18nString(UIStrings.signUpFailed) }, this.#dialog.contentElement);
      this.#isSigningUp = false;
      this.requestUpdate();
    }
  }
  performUpdate() {
    const viewInput = {
      onSignUpClick: this.#onSignUpClick.bind(this),
      onCancelClick: () => {
        this.#dialog.hide();
        this.#onCancel?.();
      },
      keepMeUpdated: this.#keepMeUpdated,
      onKeepMeUpdatedChange: (value) => {
        this.#keepMeUpdated = value;
        this.requestUpdate();
      },
      isSigningUp: this.#isSigningUp
    };
    this.#view(viewInput, void 0, this.contentElement);
  }
  static show({ onSuccess, onCancel } = {}) {
    const dialog2 = new UI.Dialog.Dialog("gdp-sign-up-dialog");
    dialog2.setAriaLabel(i18nString(UIStrings.gdpDialogAriaLabel));
    dialog2.setMaxContentSize(new Geometry.Size(384, 500));
    dialog2.setSizeBehavior(UI.GlassPane.SizeBehavior.SET_EXACT_WIDTH_MAX_HEIGHT);
    dialog2.setDimmed(true);
    new _GdpSignUpDialog({ dialog: dialog2, onSuccess, onCancel }).show(dialog2.contentElement);
    dialog2.show(
      void 0,
      /* stack */
      true
    );
  }
};

// ../../front_end/panels/common/AiCodeCompletionSummaryToolbar.ts
var AiCodeCompletionSummaryToolbar_exports = {};
__export(AiCodeCompletionSummaryToolbar_exports, {
  AiCodeCompletionSummaryToolbar: () => AiCodeCompletionSummaryToolbar,
  DEFAULT_SUMMARY_TOOLBAR_VIEW: () => DEFAULT_SUMMARY_TOOLBAR_VIEW
});
import "../../ui/components/spinners/spinners.js";
import "../../ui/components/tooltips/tooltips.js";
import "../../ui/kit/kit.js";
import * as Host2 from "../../core/host/host.js";
import * as i18n3 from "../../core/i18n/i18n.js";
import * as TextEditor from "../../ui/components/text_editor/text_editor.js";
import * as UI2 from "../../ui/legacy/legacy.js";
import { Directives, html as html2, nothing, render as render2 } from "../../ui/lit/lit.js";

// gen/front_end/panels/common/aiCodeCompletionSummaryToolbar.css.js
var aiCodeCompletionSummaryToolbar_css_default = `/*
 * Copyright 2025 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .ai-code-completion-summary-toolbar {
    display: flex;
    /* 28px outer toolbar track (--sys-size-12) minus 2px vertical inset (--sys-size-2),
     * matching --toolbar-height in toolbar.css. */
    min-height: calc(var(--sys-size-12) - var(--sys-size-2));
    background-color: var(--sys-color-cdt-base-container);
    padding: var(--sys-size-2) var(--sys-size-5);
    align-items: center;
    gap: var(--sys-size-5);
    flex-shrink: 0;
    color: var(--sys-color-on-surface-subtle);

    &:not(.has-top-border) {
      border-top: var(--sys-size-1) solid var(--sys-color-divider);
    }

    devtools-widget.disclaimer-widget {
      flex: none;
    }

    span.link {
      color: var(--sys-color-on-surface-subtle);
      /* Inside the code mirror editor, the cursor and text-decoration styling need to be provided explicitly */
      cursor: pointer;
      text-decoration: underline;

      &:focus-visible {
        outline: var(--sys-size-2) solid var(--sys-color-state-focus-ring);
        outline-offset: 0;
        border-radius: var(--sys-shape-corner-extra-small);
      }
    }

    .ai-code-completion-recitation-notice {
      white-space: nowrap;

      span.link {
        padding-left: var(--sys-size-3);
      }
    }

    &.has-disclaimer .ai-code-completion-recitation-notice {
      padding-left: var(--sys-size-5);
      border-left: var(--sys-size-1) solid var(--sys-color-divider);
    }

    @container (width < 545px) {
      &.has-disclaimer.has-recitation-notice {
        flex-direction: column;
        align-items: flex-start;
        gap: var(--sys-size-4);

        .ai-code-completion-recitation-notice {
          padding-left: 0;
          border-left: 0;
        }
      }
    }

    devtools-tooltip:popover-open {
        display: flex;
        flex-direction: column;
        align-items: center;

        .citations-tooltip-container {
            display: inline-flex;
            padding: var(--sys-size-4) var(--sys-size-5);
            flex-direction: column;
            align-items: flex-start;
            justify-content: center;
            gap: var(--sys-size-2);
            white-space: normal;

            devtools-link {
                color: var(--sys-color-primary);
                text-decoration: underline;

              &:focus-visible {
                outline: var(--sys-size-2) solid var(--sys-color-state-focus-ring);
                outline-offset: 0;
                border-radius: var(--sys-shape-corner-extra-small);
              }
          }
      }
    }
  }
}

/*# sourceURL=${import.meta.resolve("./aiCodeCompletionSummaryToolbar.css")} */`;

// ../../front_end/panels/common/AiCodeCompletionSummaryToolbar.ts
var UIStringsNotTranslate = {
  /**
   * @description Text for recitation notice
   */
  generatedCodeMayBeSubjectToALicense: "Generated code may be subject to a license",
  /**
   * @description Text for citations
   */
  viewSources: "View Sources"
};
var lockedString = i18n3.i18n.lockedString;
var { widget } = UI2.Widget;
function isHttpOrHttps(maybeUrl) {
  try {
    const url = new URL(maybeUrl);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}
var DEFAULT_SUMMARY_TOOLBAR_VIEW = (input, _output, target) => {
  const { disclaimerTooltipId, spinnerTooltipId, citations } = input;
  const hasDisclaimer = !!(disclaimerTooltipId && spinnerTooltipId);
  const hasCitations = !!(citations && citations.size > 0);
  if (input.aidaAvailability !== Host2.AidaClient.AidaAccessPreconditions.AVAILABLE || !hasDisclaimer && !hasCitations) {
    render2(nothing, target);
    return;
  }
  const toolbarClasses = Directives.classMap({
    "ai-code-completion-summary-toolbar": true,
    "has-disclaimer": hasDisclaimer,
    "has-recitation-notice": hasCitations,
    "has-top-border": input.hasTopBorder
  });
  const disclaimer = hasDisclaimer ? html2`<devtools-widget
            ${widget(TextEditor.AiCodeCompletionDisclaimer.AiCodeCompletionDisclaimer, {
    disclaimerTooltipId,
    spinnerTooltipId,
    loading: input.loading,
    disclaimerTextVariant: input.disclaimerTextVariant
  })} class="disclaimer-widget"></devtools-widget>` : nothing;
  const recitationNotice = hasCitations ? html2`<div class="ai-code-completion-recitation-notice">
                ${lockedString(UIStringsNotTranslate.generatedCodeMayBeSubjectToALicense)}
                <span class="link"
                    role="link"
                    aria-details=${input.citationsTooltipId}
                    aria-describedby=${input.citationsTooltipId}
                    tabIndex="0">
                  ${lockedString(UIStringsNotTranslate.viewSources)}&nbsp;${lockedString("(" + citations.size + ")")}
                </span>
                <devtools-tooltip
                    id=${input.citationsTooltipId}
                    variant="rich"
                    jslogContext="ai-code-completion-citations"
                ><div class="citations-tooltip-container">
                    ${Directives.repeat(citations, (citation) => html2`<devtools-link
                        tabIndex="0"
                        href=${citation}
                        jslogcontext="ai-code-completion-citations.citation-link">${citation}</devtools-link>`)}</div></devtools-tooltip>
            </div>` : nothing;
  render2(
    html2`
        <style>${aiCodeCompletionSummaryToolbar_css_default}</style>
        <div class=${toolbarClasses}>
          ${disclaimer}
          ${recitationNotice}
        </div>
        `,
    target
  );
};
var AiCodeCompletionSummaryToolbar = class extends UI2.Widget.Widget {
  #view;
  #disclaimerTooltipId;
  #spinnerTooltipId;
  #citationsTooltipId = "";
  #citations = /* @__PURE__ */ new Set();
  #loading = false;
  #hasTopBorder = false;
  #disclaimerTextVariant;
  #aidaAvailability;
  #boundOnAidaAvailabilityChange;
  constructor(propsOrElement, view) {
    super(propsOrElement instanceof HTMLElement ? propsOrElement : void 0);
    this.#boundOnAidaAvailabilityChange = this.#onAidaAvailabilityChange.bind(this);
    this.#view = view ?? DEFAULT_SUMMARY_TOOLBAR_VIEW;
    if (propsOrElement && !(propsOrElement instanceof HTMLElement)) {
      this.#disclaimerTooltipId = propsOrElement.disclaimerTooltipId;
      this.#spinnerTooltipId = propsOrElement.spinnerTooltipId;
      this.#citationsTooltipId = propsOrElement.citationsTooltipId;
      this.#hasTopBorder = propsOrElement.hasTopBorder ?? false;
      this.#disclaimerTextVariant = propsOrElement.disclaimerTextVariant;
    }
    this.requestUpdate();
  }
  set disclaimerTooltipId(value) {
    if (this.#disclaimerTooltipId === value) {
      return;
    }
    this.#disclaimerTooltipId = value;
    this.requestUpdate();
  }
  set spinnerTooltipId(value) {
    if (this.#spinnerTooltipId === value) {
      return;
    }
    this.#spinnerTooltipId = value;
    this.requestUpdate();
  }
  set citationsTooltipId(value) {
    if (this.#citationsTooltipId === value) {
      return;
    }
    this.#citationsTooltipId = value;
    this.requestUpdate();
  }
  set hasTopBorder(value) {
    if (this.#hasTopBorder === value) {
      return;
    }
    this.#hasTopBorder = value;
    this.requestUpdate();
  }
  set disclaimerTextVariant(value) {
    if (this.#disclaimerTextVariant === value) {
      return;
    }
    this.#disclaimerTextVariant = value;
    this.requestUpdate();
  }
  set loading(loading) {
    if (this.#loading !== loading) {
      this.setLoading(loading);
    }
  }
  set citations(citations) {
    const next = [...citations].filter(isHttpOrHttps);
    if (next.length === 0) {
      if (this.#citations.size > 0) {
        this.clearCitations();
      }
      return;
    }
    const nextSet = new Set(next);
    if ([...this.#citations].some((c) => !nextSet.has(c))) {
      this.clearCitations();
      this.updateCitations(next);
      return;
    }
    const added = next.filter((c) => !this.#citations.has(c));
    if (added.length > 0) {
      this.updateCitations(added);
    }
  }
  #updateAidaAvailability(aidaAvailability) {
    if (aidaAvailability !== this.#aidaAvailability) {
      this.#aidaAvailability = aidaAvailability;
      this.requestUpdate();
    }
  }
  #onAidaAvailabilityChange(ev) {
    this.#updateAidaAvailability(ev.data);
  }
  setLoading(loading) {
    this.#loading = loading;
    this.requestUpdate();
  }
  updateCitations(citations) {
    for (const citation of citations) {
      if (isHttpOrHttps(citation)) {
        this.#citations.add(citation);
      }
    }
    this.requestUpdate();
  }
  clearCitations() {
    this.#citations.clear();
    this.requestUpdate();
  }
  performUpdate() {
    this.#view(
      {
        disclaimerTooltipId: this.#disclaimerTooltipId,
        spinnerTooltipId: this.#spinnerTooltipId,
        citations: this.#citations,
        citationsTooltipId: this.#citationsTooltipId,
        loading: this.#loading,
        hasTopBorder: this.#hasTopBorder,
        aidaAvailability: this.#aidaAvailability,
        disclaimerTextVariant: this.#disclaimerTextVariant
      },
      void 0,
      this.contentElement
    );
  }
  wasShown() {
    super.wasShown();
    Host2.AidaClient.HostConfigTracker.instance().addEventListener(
      Host2.AidaClient.Events.AIDA_AVAILABILITY_CHANGED,
      this.#boundOnAidaAvailabilityChange
    );
    const initialAvailability = Host2.AidaClient.HostConfigTracker.instance().aidaAvailability;
    if (initialAvailability !== void 0) {
      this.#updateAidaAvailability(initialAvailability);
    }
  }
  willHide() {
    super.willHide();
    Host2.AidaClient.HostConfigTracker.instance().removeEventListener(
      Host2.AidaClient.Events.AIDA_AVAILABILITY_CHANGED,
      this.#boundOnAidaAvailabilityChange
    );
  }
};

// ../../front_end/panels/common/BadgeNotification.ts
import "../../ui/kit/kit.js";
import * as Common2 from "../../core/common/common.js";
import * as Host3 from "../../core/host/host.js";
import * as i18n5 from "../../core/i18n/i18n.js";
import * as Badges2 from "../../models/badges/badges.js";
import * as Buttons2 from "../../ui/components/buttons/buttons.js";
import * as UIHelpers2 from "../../ui/helpers/helpers.js";
import * as uiI18n2 from "../../ui/i18n/i18n.js";
import * as UI3 from "../../ui/legacy/legacy.js";
import * as Lit from "../../ui/lit/lit.js";
import { nothing as nothing2 } from "../../ui/lit/lit.js";
import * as VisualLogging from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/common/badgeNotification.css.js
var badgeNotification_css_default = `/*
 * Copyright 2025 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  :scope {
    position: fixed;
    z-index: 9999;
    /* subtract var(--sys-size-5) * 2 so that there is equal space on the left and on the right in small screens */
    max-width: calc(100% - 2 * var(--sys-size-5));
  }

  .container {
    display: flex;
    align-items: center;
    overflow: hidden;
    width: var(--sys-size-34);
    background: var(--sys-color-inverse-surface);
    box-shadow: var(--sys-elevation-level3);
    border-radius: var(--sys-shape-corner-small);
    font: var(--sys-typescale-body4-regular);
    animation: slideIn 100ms cubic-bezier(0, 0, 0.3, 1);
    box-sizing: border-box;
    max-width: 100%;
    padding: var(--sys-size-5) var(--sys-size-6) var(--sys-size-6) var(--sys-size-6);
  }

  .action-and-text-container {
    display: flex;
    flex-direction: column;
    gap: var(--sys-size-3);
  }

  .long-action-container {
    margin-left: auto;
    /*
    * Buttons include vertical padding for the hover area.
    * We apply a negative vertical margin to compensate for this extra space.
    * This ensures the component aligns based on the visual text height,
    * not the full clickable bounding box.
    */
    margin-block: calc(-1 * var(--sys-size-3));
  }

  .label-container {
    display: flex;
    width: 100%;
    align-items: flex-start;
    gap: var(--sys-size-3);
    padding-block: var(--sys-size-3);
    line-height: var(--sys-typescale-body3-5-line-height);
  }

  .badge-container {
    margin-right: var(--sys-size-6);
    min-width: var(--sys-size-18);
    height: var(--sys-size-18);
  }

  .badge-image {
    width: 100%;
    height: 100%;
    border-radius: var(--sys-shape-corner-full);
  }

  .badge-link {
    color: var(--sys-color-inverse-primary);
  }

  .message {
    width: 100%;
    color: var(--sys-color-inverse-on-surface);
    flex: 1 0 0;
    text-wrap: pretty;
    user-select: text;
  }

  devtools-button.dismiss {
    /*
     * Center the --sys-size-11 icon button (button.css) vertically on the first
     * text row (--sys-typescale-body3-5-line-height) and match its inset from
     * .container's top edge (--sys-size-5 plus .label-container padding-block
     * --sys-size-3) and right edge (--sys-size-6).
     */
    --dismiss-vertical-offset: calc((var(--sys-typescale-body3-5-line-height) - var(--sys-size-11)) / 2);

    margin-top: var(--dismiss-vertical-offset);
    margin-right: calc(var(--sys-size-5) + var(--sys-size-3) - var(--sys-size-6) + var(--dismiss-vertical-offset));
  }
}

@keyframes slideIn {
  from {
    transform: translateY(var(--sys-size-5));
    opacity: 0%;
  }

  to {
    opacity: 100%;
  }
}

/*# sourceURL=${import.meta.resolve("./badgeNotification.css")} */`;

// ../../front_end/panels/common/BadgeNotification.ts
var { html: html3, render: render3 } = Lit;
var UIStrings2 = {
  /**
   * @description Title for close button.
   */
  close: "Close",
  /**
   * @description Activity-based badge award notification text.
   * @example {Badge Title} PH1
   */
  activityBasedBadgeAwardMessage: "You earned the {PH1} badge! It\u2019s been added to your Developer Profile.",
  /**
   * @description Action title for navigating to the badge settings in Google Developer Profile section.
   */
  manageSettings: "Manage settings",
  /**
   * @description Action title for opening the user\'s Google Developer Profile page in a new tab.
   */
  viewProfile: "View profile",
  /**
   * @description Starter badge award notification text when the user has a Google Developer Profile but has not enabled receiving badges in DevTools yet.
   * @example {Badge Title} PH1
   * @example {Google Developer Program link} PH2
   */
  starterBadgeAwardMessageSettingDisabled: "You earned the {PH1} badge for the {PH2}! Turn on badges to claim it.",
  /**
   * @description Starter badge award notification text when the user does not have a Google Developer Profile.
   * @example {Badge Title} PH1
   * @example {Google Developer Program link} PH2
   */
  starterBadgeAwardMessageNoGdpProfile: "You earned the {PH1} badge for the {PH2}! Create a profile to claim your badge.",
  /**
   * @description Action title for dismissing the badge notification.
   */
  noThanks: "No thanks",
  /**
   * @description Action title for enabling the "Receive badges" setting.
   */
  receiveBadges: "Turn on badges",
  /**
   * @description Action title for creating a Google Developer Program profile.
   */
  createProfile: "Create profile"
};
var str_2 = i18n5.i18n.registerUIStrings("panels/common/BadgeNotification.ts", UIStrings2);
var i18nString2 = i18n5.i18n.getLocalizedString.bind(void 0, str_2);
var i18nFormatStringTemplate = uiI18n2.getFormatLocalizedStringTemplate.bind(void 0, str_2);
var lockedString2 = i18n5.i18n.lockedString;
var LEFT_OFFSET = 5;
var BOTTOM_OFFSET = 5;
var AUTO_CLOSE_TIME_IN_MS = 3e4;
var DEFAULT_VIEW2 = (input, _output, target) => {
  const actionButtons = input.actions.map((property) => {
    return html3`<devtools-button
        class="notification-button"
        @click=${() => property.onClick()}
        jslog=${VisualLogging.action(property.jslogContext).track({ click: true })}
        .variant=${Buttons2.Button.Variant.TEXT}
        .title=${property.title ?? ""}
        .inverseColorTheme=${true}
    >${property.label}</devtools-button>`;
  });
  const crossButton = html3`<devtools-button
        class="dismiss notification-button"
        @click=${input.onDismissClick}
        jslog=${VisualLogging.action("badge-notification.dismiss").track({ click: true })}
        aria-label=${i18nString2(UIStrings2.close)}
        .iconName=${"cross"}
        .variant=${Buttons2.Button.Variant.ICON}
        .title=${i18nString2(UIStrings2.close)}
        .inverseColorTheme=${true}
    ></devtools-button>`;
  render3(html3`
    <style>${badgeNotification_css_default}</style>
    <div class="container" jslog=${VisualLogging.dialog("badge-notification")}>
      <div class="badge-container" jslog=${VisualLogging.item(input.jslogContext)}>
        <img class="badge-image" role="presentation" src=${input.imageUri}>
      </div>
      <div class="action-and-text-container">
        <div class="label-container">
            <div class="message">${input.message}</div>
            ${crossButton}
        </div>
        <div class="long-action-container">${actionButtons}</div>
      </div>
    </div>
  `, target);
};
function revealBadgeSettings() {
  void Common2.Revealer.reveal(Common2.Settings.Settings.instance().resolve(Badges2.receiveGdpBadgesSettingDescriptor));
}
var BadgeNotification = class extends UI3.Widget.Widget {
  jslogContext = "";
  message = nothing2;
  imageUri = "";
  actions = [];
  isStarterBadge = false;
  #autoCloseTimeout;
  #view;
  constructor(element, view = DEFAULT_VIEW2) {
    super(element);
    this.#view = view;
    this.contentElement.role = "alert";
    this.markAsRoot();
  }
  async present(badge, reason) {
    switch (reason) {
      case Badges2.BadgeTriggerReason.AWARD:
        this.#presentActivityBasedBadge(badge);
        return;
      case Badges2.BadgeTriggerReason.STARTER_BADGE_SETTINGS_NUDGE:
        this.#presentStarterBadgeSettingsNudge(badge);
        return;
      case Badges2.BadgeTriggerReason.STARTER_BADGE_PROFILE_NUDGE:
        this.#presentStarterBadgeProfileNudge(badge);
        return;
    }
  }
  #positionNotification() {
    const boundingRect = this.contentElement.getBoundingClientRect();
    const container = UI3.UIUtils.getDevToolsBoundingElement();
    this.contentElement.positionAt(
      LEFT_OFFSET,
      container.clientHeight - boundingRect.height - BOTTOM_OFFSET,
      container
    );
  }
  #show(properties) {
    this.message = properties.message;
    this.imageUri = properties.imageUri;
    this.actions = properties.actions;
    this.isStarterBadge = properties.isStarterBadge;
    this.jslogContext = properties.jslogContext;
    this.requestUpdate();
    this.show(document.body);
    void this.updateComplete.then(() => {
      this.#positionNotification();
    });
    if (this.#autoCloseTimeout) {
      window.clearTimeout(this.#autoCloseTimeout);
    }
    this.#autoCloseTimeout = window.setTimeout(this.#onAutoClose, AUTO_CLOSE_TIME_IN_MS);
  }
  #presentStarterBadgeSettingsNudge(badge) {
    this.#show({
      message: i18nFormatStringTemplate(UIStrings2.starterBadgeAwardMessageSettingDisabled, {
        PH1: badge.title,
        PH2: html3`<devtools-link class="badge-link" href="https://developers.google.com/program" jslogcontext="program-link">${lockedString2("Google Developer Program")}</devtools-link>`
      }),
      jslogContext: badge.jslogContext,
      actions: [
        {
          label: i18nString2(UIStrings2.noThanks),
          jslogContext: "no-thanks",
          onClick: () => {
            this.#onDismissClick();
          }
        },
        {
          label: i18nString2(UIStrings2.receiveBadges),
          jslogContext: "receive-badges",
          onClick: () => {
            this.detach();
            revealBadgeSettings();
          }
        }
      ],
      imageUri: badge.imageUri,
      isStarterBadge: true
    });
  }
  #presentStarterBadgeProfileNudge(badge) {
    this.#show({
      message: i18nFormatStringTemplate(UIStrings2.starterBadgeAwardMessageNoGdpProfile, {
        PH1: badge.title,
        PH2: html3`<devtools-link class="badge-link" href="https://developers.google.com/program" .jslogContext=${"program-link"}>${lockedString2("Google Developer Program")}</devtools-link>`
      }),
      jslogContext: badge.jslogContext,
      actions: [
        {
          label: i18nString2(UIStrings2.noThanks),
          jslogContext: "no-thanks",
          onClick: () => {
            this.#onDismissClick();
          }
        },
        {
          label: i18nString2(UIStrings2.createProfile),
          jslogContext: "create-profile",
          onClick: () => {
            this.detach();
            GdpSignUpDialog.show({
              // We want to consider cancelling from the starter badge as a "snooze" for starter badge.
              onCancel: () => Badges2.UserBadges.instance().snoozeStarterBadge()
            });
          }
        }
      ],
      imageUri: badge.imageUri,
      isStarterBadge: true
    });
  }
  #presentActivityBasedBadge(badge) {
    this.#show({
      message: i18nFormatStringTemplate(UIStrings2.activityBasedBadgeAwardMessage, { PH1: badge.title }),
      jslogContext: badge.jslogContext,
      actions: [
        {
          label: i18nString2(UIStrings2.manageSettings),
          jslogContext: "manage-settings",
          onClick: () => {
            this.detach();
            revealBadgeSettings();
          }
        },
        {
          label: i18nString2(UIStrings2.viewProfile),
          jslogContext: "view-profile",
          onClick: () => {
            UIHelpers2.openInNewTab(Host3.GdpClient.GOOGLE_DEVELOPER_PROGRAM_PROFILE_LINK);
          }
        }
      ],
      imageUri: badge.imageUri,
      isStarterBadge: badge.isStarterBadge
    });
  }
  onDetach() {
    window.clearTimeout(this.#autoCloseTimeout);
  }
  #onDismissClick = () => {
    this.detach();
    if (this.isStarterBadge) {
      Badges2.UserBadges.instance().dismissStarterBadge();
    }
  };
  #onAutoClose = () => {
    this.detach();
    if (this.isStarterBadge) {
      Badges2.UserBadges.instance().snoozeStarterBadge();
    }
  };
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  performUpdate() {
    const viewInput = {
      message: this.message,
      imageUri: this.imageUri,
      actions: this.actions,
      isStarterBadge: this.isStarterBadge,
      onDismissClick: this.#onDismissClick,
      jslogContext: this.jslogContext
    };
    this.#view(viewInput, void 0, this.contentElement);
  }
};

// ../../front_end/panels/common/CPUThrottlingOption.ts
var CPUThrottlingOption_exports = {};
__export(CPUThrottlingOption_exports, {
  CPUThrottlingRates: () => CPUThrottlingRates,
  CalibratedLowTierMobileThrottlingOption: () => CalibratedLowTierMobileThrottlingOption,
  CalibratedMidTierMobileThrottlingOption: () => CalibratedMidTierMobileThrottlingOption,
  CalibrationError: () => CalibrationError,
  ExtraSlowThrottlingOption: () => ExtraSlowThrottlingOption,
  LowTierThrottlingOption: () => LowTierThrottlingOption,
  MidTierThrottlingOption: () => MidTierThrottlingOption,
  NoThrottlingOption: () => NoThrottlingOption,
  calibrationErrorToString: () => calibrationErrorToString,
  cpuThrottlingPresets: () => cpuThrottlingPresets,
  determineOptionFromRate: () => determineOptionFromRate
});
import * as Common3 from "../../core/common/common.js";
import * as i18n7 from "../../core/i18n/i18n.js";
import * as SDK from "../../core/sdk/sdk.js";
var CalibrationError = SDK.CPUThrottlingManager.CalibrationError;
var UIStrings3 = {
  /**
   * @description Text label for a menu item indicating that no throttling is applied.
   */
  noThrottling: "No throttling",
  /**
   * @description Text label for a menu item indicating that a specific slowdown multiplier is applied.
   * @example {2} PH1
   */
  dSlowdown: "{PH1}\xD7 slowdown",
  /**
   * @description Text label for a menu item indicating an average mobile device.
   */
  calibratedMidTierMobile: "Mid-tier mobile",
  /**
   * @description Text label for a menu item indicating a below-average mobile device.
   */
  calibratedLowTierMobile: "Low-tier mobile",
  /**
   * @description Text label indicating why an option is not available, because the user's device is not fast enough to emulate a device.
   */
  calibrationErrorDeviceTooWeak: "Device isn\u2019t powerful enough"
};
var str_3 = i18n7.i18n.registerUIStrings("panels/common/CPUThrottlingOption.ts", UIStrings3);
var i18nString3 = i18n7.i18n.getLocalizedString.bind(void 0, str_3);
var i18nLazyString = i18n7.i18n.getLazilyComputedLocalizedString.bind(void 0, str_3);
var CPUThrottlingRates = /* @__PURE__ */ ((CPUThrottlingRates2) => {
  CPUThrottlingRates2[CPUThrottlingRates2["NO_THROTTLING"] = 1] = "NO_THROTTLING";
  CPUThrottlingRates2[CPUThrottlingRates2["MID_TIER_MOBILE"] = 4] = "MID_TIER_MOBILE";
  CPUThrottlingRates2[CPUThrottlingRates2["LOW_TIER_MOBILE"] = 6] = "LOW_TIER_MOBILE";
  CPUThrottlingRates2[CPUThrottlingRates2["EXTRA_SLOW"] = 20] = "EXTRA_SLOW";
  CPUThrottlingRates2[CPUThrottlingRates2["MidTierMobile"] = 4 /* MID_TIER_MOBILE */] = "MidTierMobile";
  CPUThrottlingRates2[CPUThrottlingRates2["LowEndMobile"] = 6 /* LOW_TIER_MOBILE */] = "LowEndMobile";
  return CPUThrottlingRates2;
})(CPUThrottlingRates || {});
function makeFixedPresetThrottlingOption(rate) {
  return {
    title: rate === 1 ? i18nLazyString(UIStrings3.noThrottling) : i18nLazyString(UIStrings3.dSlowdown, { PH1: rate }),
    rate: () => rate,
    jslogContext: rate === 1 ? "cpu-no-throttling" : `cpu-throttled-${rate}`
  };
}
var NoThrottlingOption = makeFixedPresetThrottlingOption(1 /* NO_THROTTLING */);
var MidTierThrottlingOption = makeFixedPresetThrottlingOption(4 /* MID_TIER_MOBILE */);
var LowTierThrottlingOption = makeFixedPresetThrottlingOption(6 /* LOW_TIER_MOBILE */);
var ExtraSlowThrottlingOption = makeFixedPresetThrottlingOption(20 /* EXTRA_SLOW */);
function makeCalibratedThrottlingOption(calibratedDeviceType) {
  const getSettingValue = () => {
    const setting = Common3.Settings.Settings.instance().createSetting(
      "calibrated-cpu-throttling",
      {},
      Common3.Settings.SettingStorageType.GLOBAL
    );
    const value = setting.get();
    if (calibratedDeviceType === "low-tier-mobile") {
      return value.low ?? null;
    }
    if (calibratedDeviceType === "mid-tier-mobile") {
      return value.mid ?? null;
    }
    return null;
  };
  return {
    title() {
      const typeString = calibratedDeviceType === "low-tier-mobile" ? i18nString3(UIStrings3.calibratedLowTierMobile) : i18nString3(UIStrings3.calibratedMidTierMobile);
      const value = getSettingValue();
      if (typeof value === "number") {
        return `${typeString} \u2013 ${value.toFixed(1)}\xD7`;
      }
      return typeString;
    },
    rate() {
      const value = getSettingValue();
      if (typeof value === "number") {
        return value;
      }
      return 0;
    },
    calibratedDeviceType,
    jslogContext: `cpu-throttled-calibrated-${calibratedDeviceType}`
  };
}
var CalibratedLowTierMobileThrottlingOption = makeCalibratedThrottlingOption("low-tier-mobile");
var CalibratedMidTierMobileThrottlingOption = makeCalibratedThrottlingOption("mid-tier-mobile");
function calibrationErrorToString(error) {
  if (error === CalibrationError.DEVICE_TOO_WEAK) {
    return i18nString3(UIStrings3.calibrationErrorDeviceTooWeak);
  }
  return error;
}
var cpuThrottlingPresets = [
  NoThrottlingOption,
  MidTierThrottlingOption,
  LowTierThrottlingOption,
  ExtraSlowThrottlingOption,
  CalibratedLowTierMobileThrottlingOption,
  CalibratedMidTierMobileThrottlingOption
];
function determineOptionFromRate(rate, currentOption) {
  if (currentOption && currentOption.rate() === rate) {
    return currentOption;
  }
  return cpuThrottlingPresets.find((o) => o.rate() === rate) || NoThrottlingOption;
}

// ../../front_end/panels/common/ExtensionPanel.ts
var ExtensionPanel_exports = {};
__export(ExtensionPanel_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW4,
  ExtensionButton: () => ExtensionButton,
  ExtensionPanel: () => ExtensionPanel,
  ExtensionSidebarPane: () => ExtensionSidebarPane,
  SIDEBAR_PANE_DEFAULT_VIEW: () => SIDEBAR_PANE_DEFAULT_VIEW
});
import * as Platform from "../../core/platform/platform.js";
import * as SDK2 from "../../core/sdk/sdk.js";
import * as Extensions from "../../models/extensions/extensions.js";
import * as Buttons3 from "../../ui/components/buttons/buttons.js";
import * as ObjectUI from "../../ui/legacy/components/object_ui/object_ui.js";
import * as UI5 from "../../ui/legacy/legacy.js";
import { Directives as Directives3, html as html5, nothing as nothing3, render as render5 } from "../../ui/lit/lit.js";

// ../../front_end/panels/common/ExtensionView.ts
var ExtensionView_exports = {};
__export(ExtensionView_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW3,
  ExtensionIframe: () => ExtensionIframe,
  ExtensionNotifierView: () => ExtensionNotifierView,
  ExtensionView: () => ExtensionView
});
import * as UI4 from "../../ui/legacy/legacy.js";
import { Directives as Directives2, html as html4, render as render4 } from "../../ui/lit/lit.js";
var { ref } = Directives2;
var DEFAULT_VIEW3 = (input, output, target) => {
  render4(html4`<iframe
    ${ref((element) => {
    output.getContentWindow = element instanceof HTMLIFrameElement ? () => element.contentWindow : void 0;
  })}
    src=${input.src}
    allow="language-model; summarizer; translator; language-detector; writer; rewriter; proofreader; clipboard-write; autoplay"
    class=${input.className}
    @load=${input.onLoad}></iframe>`, target);
};
var ExtensionView = class extends UI4.Widget.Widget {
  #server;
  #id = "";
  #src = "";
  #className = "";
  #getContentWindow;
  #hasRendered = false;
  #frameIndex;
  #isNotifiedShown = false;
  #view;
  constructor(element, view = DEFAULT_VIEW3) {
    super(element);
    this.#view = view;
    this.setHideOnDetach();
  }
  set data({ server, id, src, className }) {
    const targetChanged = server !== this.#server || id !== this.#id;
    const srcChanged = src !== this.#src;
    const classNameChanged = className !== this.#className;
    if (!targetChanged && !srcChanged && !classNameChanged) {
      return;
    }
    if ((targetChanged || srcChanged) && this.#isNotifiedShown && this.#server && this.#id) {
      this.#isNotifiedShown = false;
      this.#server.notifyViewHidden(this.#id);
    }
    this.#server = server;
    this.#id = id;
    this.#className = className;
    if (srcChanged) {
      this.#src = src;
      this.#frameIndex = void 0;
    }
    if (srcChanged || classNameChanged) {
      this.requestUpdate();
    }
    if (this.isShowing() && typeof this.#frameIndex === "number" && !this.#isNotifiedShown && this.#server && this.#id) {
      this.#isNotifiedShown = true;
      this.#server.notifyViewShown(this.#id, this.#frameIndex);
    }
  }
  performUpdate() {
    this.#hasRendered = true;
    const output = {};
    this.#view(
      {
        src: this.#src,
        className: this.#className,
        onLoad: this.#onLoad.bind(this)
      },
      output,
      this.element
    );
    this.#getContentWindow = output.getContentWindow;
  }
  wasShown() {
    if (!this.#hasRendered) {
      this.requestUpdate();
    }
    super.wasShown();
    if (typeof this.#frameIndex === "number" && !this.#isNotifiedShown && this.#server && this.#id) {
      this.#isNotifiedShown = true;
      this.#server.notifyViewShown(this.#id, this.#frameIndex);
    }
  }
  willHide() {
    super.willHide();
    if (typeof this.#frameIndex === "number" && this.#isNotifiedShown && this.#server && this.#id) {
      this.#isNotifiedShown = false;
      this.#server.notifyViewHidden(this.#id);
    }
  }
  #onLoad() {
    const contentWindow = this.#getContentWindow?.();
    if (!contentWindow) {
      return;
    }
    const frames = window.frames;
    this.#frameIndex = Array.prototype.indexOf.call(frames, contentWindow);
    if (this.isShowing() && !this.#isNotifiedShown && this.#server && this.#id) {
      this.#isNotifiedShown = true;
      this.#server.notifyViewShown(this.#id, this.#frameIndex);
    }
  }
};
var ExtensionNotifierView = class extends UI4.Widget.VBox {
  #server;
  #id = "";
  #isNotifiedShown = false;
  set data({ server, id }) {
    if (server === this.#server && id === this.#id) {
      return;
    }
    if (this.#isNotifiedShown && this.#server && this.#id) {
      this.#isNotifiedShown = false;
      this.#server.notifyViewHidden(this.#id);
    }
    this.#server = server;
    this.#id = id;
    if (this.isShowing() && !this.#isNotifiedShown && this.#server && this.#id) {
      this.#isNotifiedShown = true;
      this.#server.notifyViewShown(this.#id);
    }
  }
  wasShown() {
    super.wasShown();
    if (!this.#isNotifiedShown && this.#server && this.#id) {
      this.#isNotifiedShown = true;
      this.#server.notifyViewShown(this.#id);
    }
  }
  willHide() {
    super.willHide();
    if (this.#isNotifiedShown && this.#server && this.#id) {
      this.#isNotifiedShown = false;
      this.#server.notifyViewHidden(this.#id);
    }
  }
};
var ExtensionIframe = class {
  #descriptor;
  #iframe;
  #isShowing = false;
  #isLoaded = false;
  constructor(descriptor) {
    this.#descriptor = descriptor;
    this.#iframe = document.createElement("iframe");
    this.#iframe.src = descriptor.pagePath;
    this.#iframe.onload = this.#onIframeLoad;
  }
  #onIframeLoad = () => {
    this.#isLoaded = true;
    if (this.#isShowing) {
      this.#descriptor.onShown();
    }
  };
  show() {
    if (this.#isShowing) {
      return;
    }
    this.#isShowing = true;
    if (this.#isLoaded) {
      this.#descriptor.onShown();
    }
  }
  hide() {
    if (!this.#isShowing) {
      return;
    }
    this.#isShowing = false;
    this.#isLoaded = false;
    this.#descriptor.onHidden();
  }
  frame() {
    return this.#iframe;
  }
};

// ../../front_end/panels/common/ExtensionPanel.ts
var { repeat, styleMap } = Directives3;
var { widget: widget2, widgetRef } = UI5.Widget;
var DEFAULT_VIEW4 = (input, output, target) => {
  render5(html5`
    <devtools-toolbar ?hidden=${input.toolbarItems.length === 0}>
      ${repeat(input.toolbarItems, (item3) => item3.id, (item3) => html5`
        <devtools-button
          class="toolbar-button toolbar-item"
          style=${styleMap({ backgroundImage: item3.iconURL ? `url(${item3.iconURL})` : void 0 })}
          title=${item3.tooltip}
          ?disabled=${item3.disabled}
          .data=${{
    variant: Buttons3.Button.Variant.TEXT,
    reducedFocusRing: true,
    title: item3.tooltip,
    disabled: item3.disabled
  }}
          @click=${item3.onClick}
        ></devtools-button>
      `)}
    </devtools-toolbar>
    <devtools-widget class="vbox flex-auto"
      ${widget2(UI5.SearchableView.SearchableView, { searchProvider: input.searchProvider })}
      ${widgetRef(UI5.SearchableView.SearchableView, (e) => {
    output.searchableView = e;
  })}>
      ${widget2(ExtensionView, {
    data: {
      server: input.server,
      id: input.id,
      src: input.pageURL,
      className: "extension"
    }
  })}
    </devtools-widget>
  `, target);
};
var ExtensionPanel = class extends UI5.Panel.Panel {
  #server;
  #id;
  #pageURL;
  #toolbarItems = [];
  #view;
  #searchableView;
  constructor(server, panelName, id, pageURL, view = DEFAULT_VIEW4) {
    super(panelName);
    this.#server = server;
    this.#id = id;
    this.#pageURL = pageURL;
    this.#view = view;
    this.setHideOnDetach();
    this.performUpdate();
  }
  performUpdate() {
    const output = {};
    this.#view(
      {
        server: this.#server,
        id: this.#id,
        pageURL: this.#pageURL,
        searchProvider: this,
        toolbarItems: this.#toolbarItems.map((item3) => item3.data())
      },
      output,
      this.element
    );
    if (output.searchableView) {
      this.#searchableView = output.searchableView;
    }
  }
  addToolbarItem(item3) {
    item3.setOnUpdate(() => this.requestUpdate());
    this.#toolbarItems.push(item3);
    this.requestUpdate();
  }
  onSearchCanceled() {
    this.#server.notifySearchAction(this.#id, Extensions.ExtensionAPI.PrivateAPI.Panels.SearchAction.CancelSearch);
    this.#searchableView?.updateSearchMatchesCount(0);
  }
  searchableView() {
    return this.#searchableView ?? null;
  }
  performSearch(searchConfig, _shouldJump, _jumpBackwards) {
    const query = searchConfig.query;
    this.#server.notifySearchAction(
      this.#id,
      Extensions.ExtensionAPI.PrivateAPI.Panels.SearchAction.PerformSearch,
      query
    );
  }
  supportsMatchCounts() {
    return false;
  }
  jumpToNextSearchResult() {
    this.#server.notifySearchAction(this.#id, Extensions.ExtensionAPI.PrivateAPI.Panels.SearchAction.NextSearchResult);
  }
  jumpToPreviousSearchResult() {
    this.#server.notifySearchAction(
      this.#id,
      Extensions.ExtensionAPI.PrivateAPI.Panels.SearchAction.PreviousSearchResult
    );
  }
  supportsCaseSensitiveSearch() {
    return false;
  }
  supportsWholeWordSearch() {
    return false;
  }
  supportsRegexSearch() {
    return false;
  }
};
var ExtensionButton = class {
  #id;
  #server;
  #iconURL = "";
  #tooltip = "";
  #disabled = false;
  #onUpdate;
  constructor(server, id, iconURL, tooltip, disabled) {
    this.#server = server;
    this.#id = id;
    this.update(iconURL, tooltip, disabled);
  }
  setOnUpdate(onUpdate) {
    this.#onUpdate = onUpdate;
  }
  update(iconURL, tooltip, disabled) {
    if (typeof iconURL === "string") {
      this.#iconURL = iconURL;
    }
    if (typeof tooltip === "string") {
      this.#tooltip = tooltip;
    }
    if (typeof disabled === "boolean") {
      this.#disabled = disabled;
    }
    this.#onUpdate?.();
  }
  data() {
    return {
      id: this.#id,
      iconURL: this.#iconURL,
      tooltip: this.#tooltip,
      disabled: this.#disabled,
      onClick: () => {
        this.#server.notifyButtonClicked(this.#id);
      }
    };
  }
  toolbarButton() {
    return this;
  }
};
var hashIdentifier = (id) => Platform.StringUtilities.hashCode(id).toString(36);
var cleanIdentifier = (id) => Platform.StringUtilities.sanitizeIdentifier(id) || hashIdentifier(id);
var SIDEBAR_PANE_DEFAULT_VIEW = (input, _output, target) => {
  const existingWidget = target.firstElementChild ? UI5.Widget.Widget.get(target.firstElementChild) : void 0;
  if (existingWidget instanceof ExtensionView && !input.pageURL || existingWidget instanceof ExtensionNotifierView && (Boolean(input.pageURL) || !input.showObjectProperties)) {
    existingWidget.hideWidget();
  }
  render5(html5`
    ${input.pageURL ? widget2(ExtensionView, {
    data: {
      server: input.server,
      id: input.id,
      src: input.pageURL,
      className: "extension fill"
    }
  }) : input.showObjectProperties ? html5`
      <devtools-widget ${widget2(ExtensionNotifierView, {
    data: {
      server: input.server,
      id: input.id
    }
  })} ${widgetRef(ExtensionNotifierView, () => {
  })}>
        ${input.objectTree ? html5`<devtools-widget
          ${widget2(ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget, {
    objectTree: input.objectTree,
    title: input.objectTitle ? html5`<span>${input.objectTitle}</span>` : void 0
  })}
          ${widgetRef(ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget, () => {
  })}
        ></devtools-widget>` : nothing3}
      </devtools-widget>
    ` : nothing3}
  `, target, {
    container: {
      classes: ["fill"],
      attributes: {
        style: input.height && CSS.supports("height", input.height) ? `height: ${input.height}` : void 0
      }
    }
  });
};
var ExtensionSidebarPane = class extends UI5.View.SimpleView {
  #panelName;
  #server;
  #id;
  #view;
  #pageURL;
  #height;
  #showObjectProperties = false;
  #objectTree;
  #objectTitle;
  constructor(server, panelName, title, id, extensionId = "extension", view = SIDEBAR_PANE_DEFAULT_VIEW) {
    const viewId = `extension-sidebar-${cleanIdentifier(extensionId)}-${cleanIdentifier(panelName)}-${hashIdentifier(title)}`;
    super({ title, viewId });
    this.#panelName = panelName;
    this.#server = server;
    this.#id = id;
    this.#view = view;
    this.requestUpdate();
  }
  performUpdate() {
    this.#view(
      {
        server: this.#server,
        id: this.#id,
        pageURL: this.#pageURL,
        height: this.#height,
        showObjectProperties: this.#showObjectProperties,
        objectTree: this.#objectTree,
        objectTitle: this.#objectTitle
      },
      void 0,
      this.element
    );
  }
  id() {
    return this.#id;
  }
  panelName() {
    return this.#panelName;
  }
  setObject(object, title, callback) {
    this.#pageURL = void 0;
    this.#showObjectProperties = true;
    this.#setObject(SDK2.RemoteObject.RemoteObject.fromLocalObject(object), title, callback);
  }
  setExpression(expression, title, evaluateOptions, securityOrigin, callback) {
    this.#createObjectPropertiesView();
    this.#server.evaluate(
      expression,
      true,
      false,
      evaluateOptions,
      securityOrigin,
      this.#onEvaluate.bind(this, title, callback)
    );
  }
  setPage(url) {
    this.#showObjectProperties = false;
    this.#objectTree = void 0;
    this.#objectTitle = void 0;
    this.#pageURL = url;
    if (!this.#height) {
      this.#height = "150px";
    }
    this.requestUpdate();
  }
  setHeight(height) {
    if (this.#height === height) {
      return;
    }
    this.#height = height;
    this.requestUpdate();
  }
  #onEvaluate(title, callback, error, result, _wasThrown) {
    if (error) {
      callback(error.toString());
    } else if (!result) {
      callback();
    } else {
      this.#setObject(result, title, callback);
    }
  }
  #createObjectPropertiesView() {
    if (this.#showObjectProperties) {
      return;
    }
    this.#pageURL = void 0;
    this.#objectTree = void 0;
    this.#objectTitle = void 0;
    this.#showObjectProperties = true;
    this.requestUpdate();
  }
  #setObject(object, title, callback) {
    if (!this.#showObjectProperties) {
      callback("operation cancelled");
      return;
    }
    const objectTree = new ObjectUI.ObjectPropertiesSection.ObjectTree(object, {
      readOnly: true,
      propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED
    });
    objectTree.expanded = true;
    this.#objectTree = objectTree;
    this.#objectTitle = title;
    this.requestUpdate();
    void this.updateComplete.then(() => UI5.Widget.Widget.allUpdatesComplete).then(() => {
      callback();
    });
  }
};

// ../../front_end/panels/common/ExtensionServer.ts
var ExtensionServer_exports = {};
__export(ExtensionServer_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW5,
  Events: () => Events,
  ExtensionFramesWidget: () => ExtensionFramesWidget,
  ExtensionServer: () => ExtensionServer,
  ExtensionStatus: () => ExtensionStatus,
  HostsPolicy: () => HostsPolicy,
  RevealableNetworkRequestFilter: () => RevealableNetworkRequestFilter
});
import * as Common4 from "../../core/common/common.js";
import * as Host4 from "../../core/host/host.js";
import * as i18n9 from "../../core/i18n/i18n.js";
import * as Platform2 from "../../core/platform/platform.js";
import * as Root from "../../core/root/root.js";
import * as SDK3 from "../../core/sdk/sdk.js";
import * as TextUtils from "../../core/text_utils/text_utils.js";
import * as Bindings from "../../models/bindings/bindings.js";
import * as Extensions2 from "../../models/extensions/extensions.js";
import * as HAR from "../../models/har/har.js";
import * as Logs from "../../models/logs/logs.js";
import * as Persistence from "../../models/persistence/persistence.js";
import * as Workspace from "../../models/workspace/workspace.js";
import * as Components from "../../ui/legacy/components/utils/utils.js";
import * as UI6 from "../../ui/legacy/legacy.js";
import * as ThemeSupport from "../../ui/legacy/theme_support/theme_support.js";
import { Directives as Directives4, html as html6, render as render6 } from "../../ui/lit/lit.js";
var { ifDefined, repeat: repeat2 } = Directives4;
var extensionOrigins = /* @__PURE__ */ new WeakMap();
var extensionServerInstance;
function parseCanonicalURL(url) {
  try {
    let parsedURL = new URL(url);
    while (parsedURL.protocol === "blob:" || parsedURL.protocol === "filesystem:") {
      parsedURL = new URL(parsedURL.href.slice(parsedURL.protocol.length));
    }
    return parsedURL;
  } catch {
    return null;
  }
}
var HostsPolicy = class _HostsPolicy {
  constructor(runtimeAllowedHosts, runtimeBlockedHosts) {
    this.runtimeAllowedHosts = runtimeAllowedHosts;
    this.runtimeBlockedHosts = runtimeBlockedHosts;
  }
  runtimeAllowedHosts;
  runtimeBlockedHosts;
  static create(policy) {
    const runtimeAllowedHosts = [];
    const runtimeBlockedHosts = [];
    if (policy) {
      for (const pattern of policy.runtimeAllowedHosts) {
        const parsedPattern = Extensions2.HostUrlPattern.HostUrlPattern.parse(pattern);
        if (!parsedPattern) {
          return null;
        }
        runtimeAllowedHosts.push(parsedPattern);
      }
      for (const pattern of policy.runtimeBlockedHosts) {
        const parsedPattern = Extensions2.HostUrlPattern.HostUrlPattern.parse(pattern);
        if (!parsedPattern) {
          return null;
        }
        runtimeBlockedHosts.push(parsedPattern);
      }
    }
    return new _HostsPolicy(runtimeAllowedHosts, runtimeBlockedHosts);
  }
  isAllowedOnURL(inspectedURL) {
    if (!inspectedURL) {
      return this.runtimeBlockedHosts.length === 0;
    }
    if (this.runtimeBlockedHosts.some((pattern) => pattern.matchesUrl(inspectedURL)) && !this.runtimeAllowedHosts.some((pattern) => pattern.matchesUrl(inspectedURL))) {
      return false;
    }
    return true;
  }
};
var RegisteredExtension = class {
  constructor(origin, name, hostsPolicy, allowFileAccess) {
    this.origin = origin;
    this.name = name;
    this.hostsPolicy = hostsPolicy;
    this.allowFileAccess = allowFileAccess;
  }
  origin;
  name;
  hostsPolicy;
  allowFileAccess;
  isAllowedOnTarget(inspectedURL) {
    if (!inspectedURL) {
      inspectedURL = SDK3.TargetManager.TargetManager.instance().primaryPageTarget()?.inspectedURL();
    }
    if (!inspectedURL) {
      return false;
    }
    const parsedURL = parseCanonicalURL(inspectedURL);
    if (!parsedURL) {
      return false;
    }
    inspectedURL = parsedURL.href;
    if (parsedURL.protocol === "chrome-extension:") {
      if (parsedURL.origin !== this.origin) {
        if (!Root.Runtime.hostConfig.extensionsOnChromeUrls?.enabled) {
          return false;
        }
      }
    }
    if (!ExtensionServer.canInspectURL(inspectedURL)) {
      return false;
    }
    if (!this.hostsPolicy.isAllowedOnURL(inspectedURL)) {
      return false;
    }
    if (!this.allowFileAccess) {
      return parsedURL.protocol !== "file:";
    }
    return true;
  }
};
var RevealableNetworkRequestFilter = class {
  constructor(filter) {
    this.filter = filter;
  }
  filter;
};
var DEFAULT_VIEW5 = (input, _output, target) => {
  render6(html6`
    ${repeat2(input.frames, (frame) => frame.key, (frame) => html6`
      <iframe
        src=${frame.startPage}
        data-devtools-extension=${ifDefined(frame.name)}
        style="display: none;"></iframe>
    `)}
  `, target, { container: { attributes: { style: "display: contents" } } });
};
var ExtensionFramesWidget = class extends UI6.Widget.Widget {
  #view;
  #frames = [];
  #nextKey = 0;
  constructor(element, view = DEFAULT_VIEW5) {
    super(element);
    this.#view = view;
  }
  addFrame({ startPage, name }) {
    this.#frames.push({ key: this.#nextKey++, startPage, name });
    this.requestUpdate();
  }
  clear() {
    this.#frames.length = 0;
    this.#nextKey = 0;
    this.requestUpdate();
  }
  wasShown() {
    super.wasShown();
    if (this.#frames.length > 0) {
      this.requestUpdate();
    }
  }
  performUpdate() {
    this.#view({ frames: [...this.#frames] }, void 0, this.contentElement);
  }
};
var ExtensionServer = class _ExtensionServer extends Common4.ObjectWrapper.ObjectWrapper {
  clientObjects;
  handlers;
  subscribers;
  subscriptionStartHandlers;
  subscriptionStopHandlers;
  extraHeaders;
  requests;
  requestIds;
  lastRequestId;
  registeredExtensions;
  status;
  #sidebarPanes;
  extensionsEnabled;
  inspectedTabId;
  extensionAPITestHook;
  themeChangeHandlers = /* @__PURE__ */ new Map();
  recorderViewPortMap;
  #pendingExtensions = [];
  // Origin of the extension that currently owns the extension-set user agent
  // override in MultitargetNetworkManager, if any.
  userAgentOverrideOwner = null;
  #framesWidget;
  constructor(framesWidget = new ExtensionFramesWidget()) {
    super();
    this.#framesWidget = framesWidget;
    this.clientObjects = /* @__PURE__ */ new Map();
    this.handlers = /* @__PURE__ */ new Map();
    this.subscribers = /* @__PURE__ */ new Map();
    this.recorderViewPortMap = /* @__PURE__ */ new Map();
    this.subscriptionStartHandlers = /* @__PURE__ */ new Map();
    this.subscriptionStopHandlers = /* @__PURE__ */ new Map();
    this.extraHeaders = /* @__PURE__ */ new Map();
    this.requests = /* @__PURE__ */ new Map();
    this.requestIds = /* @__PURE__ */ new Map();
    this.lastRequestId = 0;
    this.registeredExtensions = /* @__PURE__ */ new Map();
    this.status = new ExtensionStatus();
    this.#sidebarPanes = [];
    this.extensionsEnabled = true;
    this.registerHandler(
      Extensions2.ExtensionAPI.PrivateAPI.Commands.AddRequestHeaders,
      this.onAddRequestHeaders.bind(this)
    );
    this.registerHandler(Extensions2.ExtensionAPI.PrivateAPI.Commands.CreatePanel, this.onCreatePanel.bind(this));
    this.registerHandler(
      Extensions2.ExtensionAPI.PrivateAPI.Commands.CreateSidebarPane,
      this.onCreateSidebarPane.bind(this)
    );
    this.registerHandler(
      Extensions2.ExtensionAPI.PrivateAPI.Commands.CreateToolbarButton,
      this.onCreateToolbarButton.bind(this)
    );
    this.registerHandler(
      Extensions2.ExtensionAPI.PrivateAPI.Commands.EvaluateOnInspectedPage,
      this.onEvaluateOnInspectedPage.bind(this)
    );
    this.registerHandler(
      Extensions2.ExtensionAPI.PrivateAPI.Commands.ForwardKeyboardEvent,
      this.onForwardKeyboardEvent.bind(this)
    );
    this.registerHandler(Extensions2.ExtensionAPI.PrivateAPI.Commands.GetHAR, this.onGetHAR.bind(this));
    this.registerHandler(
      Extensions2.ExtensionAPI.PrivateAPI.Commands.GetPageResources,
      this.onGetPageResources.bind(this)
    );
    this.registerHandler(
      Extensions2.ExtensionAPI.PrivateAPI.Commands.GetRequestContent,
      this.onGetRequestContent.bind(this)
    );
    this.registerHandler(
      Extensions2.ExtensionAPI.PrivateAPI.Commands.GetResourceContent,
      this.onGetResourceContent.bind(this)
    );
    this.registerHandler(Extensions2.ExtensionAPI.PrivateAPI.Commands.Reload, this.onReload.bind(this));
    this.registerHandler(
      Extensions2.ExtensionAPI.PrivateAPI.Commands.SetOpenResourceHandler,
      this.onSetOpenResourceHandler.bind(this)
    );
    this.registerHandler(
      Extensions2.ExtensionAPI.PrivateAPI.Commands.SetThemeChangeHandler,
      this.onSetThemeChangeHandler.bind(this)
    );
    this.registerHandler(
      Extensions2.ExtensionAPI.PrivateAPI.Commands.SetResourceContent,
      this.onSetResourceContent.bind(this)
    );
    this.registerHandler(
      Extensions2.ExtensionAPI.PrivateAPI.Commands.AttachSourceMapToResource,
      this.onAttachSourceMapToResource.bind(this)
    );
    this.registerHandler(
      Extensions2.ExtensionAPI.PrivateAPI.Commands.SetSidebarHeight,
      this.onSetSidebarHeight.bind(this)
    );
    this.registerHandler(
      Extensions2.ExtensionAPI.PrivateAPI.Commands.SetSidebarContent,
      this.onSetSidebarContent.bind(this)
    );
    this.registerHandler(Extensions2.ExtensionAPI.PrivateAPI.Commands.SetSidebarPage, this.onSetSidebarPage.bind(this));
    this.registerHandler(Extensions2.ExtensionAPI.PrivateAPI.Commands.ShowPanel, this.onShowPanel.bind(this));
    this.registerHandler(Extensions2.ExtensionAPI.PrivateAPI.Commands.Subscribe, this.onSubscribe.bind(this));
    this.registerHandler(Extensions2.ExtensionAPI.PrivateAPI.Commands.OpenResource, this.onOpenResource.bind(this));
    this.registerHandler(Extensions2.ExtensionAPI.PrivateAPI.Commands.Unsubscribe, this.onUnsubscribe.bind(this));
    this.registerHandler(Extensions2.ExtensionAPI.PrivateAPI.Commands.UpdateButton, this.onUpdateButton.bind(this));
    this.registerHandler(
      Extensions2.ExtensionAPI.PrivateAPI.Commands.RegisterLanguageExtensionPlugin,
      this.registerLanguageExtensionEndpoint.bind(this)
    );
    this.registerHandler(
      Extensions2.ExtensionAPI.PrivateAPI.Commands.GetWasmLinearMemory,
      this.onGetWasmLinearMemory.bind(this)
    );
    this.registerHandler(Extensions2.ExtensionAPI.PrivateAPI.Commands.GetWasmGlobal, this.onGetWasmGlobal.bind(this));
    this.registerHandler(Extensions2.ExtensionAPI.PrivateAPI.Commands.GetWasmLocal, this.onGetWasmLocal.bind(this));
    this.registerHandler(Extensions2.ExtensionAPI.PrivateAPI.Commands.GetWasmOp, this.onGetWasmOp.bind(this));
    this.registerHandler(
      Extensions2.ExtensionAPI.PrivateAPI.Commands.RegisterRecorderExtensionPlugin,
      this.registerRecorderExtensionEndpoint.bind(this)
    );
    this.registerHandler(
      Extensions2.ExtensionAPI.PrivateAPI.Commands.ReportResourceLoad,
      this.onReportResourceLoad.bind(this)
    );
    this.registerHandler(
      Extensions2.ExtensionAPI.PrivateAPI.Commands.SetFunctionRangesForScript,
      this.onSetFunctionRangesForScript.bind(this)
    );
    this.registerHandler(
      Extensions2.ExtensionAPI.PrivateAPI.Commands.CreateRecorderView,
      this.onCreateRecorderView.bind(this)
    );
    this.registerHandler(
      Extensions2.ExtensionAPI.PrivateAPI.Commands.ShowRecorderView,
      this.onShowRecorderView.bind(this)
    );
    this.registerHandler(
      Extensions2.ExtensionAPI.PrivateAPI.Commands.ShowNetworkPanel,
      this.onShowNetworkPanel.bind(this)
    );
    window.addEventListener("message", this.onWindowMessage, false);
    const existingTabId = window.DevToolsAPI?.getInspectedTabId?.();
    if (existingTabId) {
      this.setInspectedTabId({ data: existingTabId });
    }
    Host4.InspectorFrontendHost.InspectorFrontendHostInstance.events.addEventListener(
      Host4.InspectorFrontendHostAPI.Events.SetInspectedTabId,
      this.setInspectedTabId,
      this
    );
    this.initExtensions();
    ThemeSupport.ThemeSupport.instance().addEventListener(ThemeSupport.ThemeChangeEvent.eventName, this.#onThemeChange);
  }
  get isEnabledForTest() {
    return this.extensionsEnabled;
  }
  framesWidget() {
    return this.#framesWidget;
  }
  dispose() {
    this.#framesWidget.clear();
    this.#framesWidget.detach();
    ThemeSupport.ThemeSupport.instance().removeEventListener(
      ThemeSupport.ThemeChangeEvent.eventName,
      this.#onThemeChange
    );
    SDK3.TargetManager.TargetManager.instance().removeEventListener(
      SDK3.TargetManager.Events.INSPECTED_URL_CHANGED,
      this.inspectedURLChanged,
      this
    );
    SDK3.NetworkManager.MultitargetNetworkManager.instance().removeEventListener(
      SDK3.NetworkManager.MultitargetNetworkManager.Events.USER_AGENT_CHANGED,
      this.#onUserAgentChanged,
      this
    );
    Host4.InspectorFrontendHost.InspectorFrontendHostInstance.events.removeEventListener(
      Host4.InspectorFrontendHostAPI.Events.SetInspectedTabId,
      this.setInspectedTabId,
      this
    );
    window.removeEventListener("message", this.onWindowMessage, false);
  }
  #onUserAgentChanged = () => {
    this.userAgentOverrideOwner = null;
  };
  #onThemeChange = () => {
    const themeName = ThemeSupport.ThemeSupport.instance().themeName();
    for (const port of this.themeChangeHandlers.values()) {
      port.postMessage({ command: Extensions2.ExtensionAPI.PrivateAPI.Events.ThemeChange, themeName });
    }
  };
  static instance(opts = { forceNew: null }) {
    const { forceNew, framesWidget } = opts;
    if (!extensionServerInstance || forceNew) {
      extensionServerInstance?.dispose();
      extensionServerInstance = new _ExtensionServer(framesWidget);
    }
    return extensionServerInstance;
  }
  static removeInstance() {
    extensionServerInstance?.dispose();
    extensionServerInstance = null;
  }
  initializeExtensions() {
    if (this.inspectedTabId !== null) {
      Host4.InspectorFrontendHost.InspectorFrontendHostInstance.setAddExtensionCallback(this.addExtension.bind(this));
    }
  }
  hasExtensions() {
    return Boolean(this.registeredExtensions.size);
  }
  notifySearchAction(panelId, action5, searchString) {
    this.postNotification(Extensions2.ExtensionAPI.PrivateAPI.Events.PanelSearch + panelId, [action5, searchString]);
  }
  notifyViewShown(identifier, frameIndex) {
    this.postNotification(Extensions2.ExtensionAPI.PrivateAPI.Events.ViewShown + identifier, [frameIndex]);
  }
  notifyViewHidden(identifier) {
    this.postNotification(Extensions2.ExtensionAPI.PrivateAPI.Events.ViewHidden + identifier, []);
  }
  notifyButtonClicked(identifier) {
    this.postNotification(Extensions2.ExtensionAPI.PrivateAPI.Events.ButtonClicked + identifier, []);
  }
  profilingStarted() {
    this.postNotification(Extensions2.ExtensionAPI.PrivateAPI.Events.ProfilingStarted, []);
  }
  profilingStopped() {
    this.postNotification(Extensions2.ExtensionAPI.PrivateAPI.Events.ProfilingStopped, []);
  }
  registerLanguageExtensionEndpoint(message, sharedPort) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.RegisterLanguageExtensionPlugin) {
      return this.status.E_BADARG(
        "command",
        `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.RegisterLanguageExtensionPlugin}`
      );
    }
    const { pluginManager } = Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance();
    const { pluginName, port, supportedScriptTypes: { language, symbol_types } } = message;
    const symbolTypesArray = Array.isArray(symbol_types) && symbol_types.every((e) => typeof e === "string") ? symbol_types : [];
    const extensionOrigin = this.getExtensionOrigin(sharedPort);
    const registration = this.registeredExtensions.get(extensionOrigin);
    if (!registration) {
      throw new Error("Received a message from an unregistered extension");
    }
    const endpoint = new Extensions2.LanguageExtensionEndpoint.LanguageExtensionEndpoint(
      extensionOrigin,
      pluginName,
      { language, symbol_types: symbolTypesArray },
      port,
      pluginManager,
      {
        allowFileAccess: registration.allowFileAccess,
        canInspectScript: (script) => this.extensionEnabled(sharedPort) && this.extensionAllowedOnScript(script, registration)
      }
    );
    pluginManager.addPlugin(endpoint);
    return this.status.OK();
  }
  async loadWasmValue(expectValue, convert, expression, stopId, port) {
    const { pluginManager } = Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance();
    const callFrame = pluginManager.callFrameForStopId(stopId);
    if (!callFrame) {
      return this.status.E_BADARG("stopId", "Unknown stop id");
    }
    if (!this.extensionAllowedOnScript(callFrame.script, port)) {
      return this.status.E_FAILED("Permission denied");
    }
    const result = await callFrame.debuggerModel.agent.invoke_evaluateOnCallFrame({
      callFrameId: callFrame.id,
      expression,
      silent: true,
      returnByValue: !expectValue,
      generatePreview: expectValue,
      throwOnSideEffect: true
    });
    if (!result.exceptionDetails && !result.getError()) {
      return convert(result.result);
    }
    return this.status.E_FAILED("Failed");
  }
  async onGetWasmLinearMemory(message, port) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.GetWasmLinearMemory) {
      return this.status.E_BADARG(
        "command",
        `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.GetWasmLinearMemory}`
      );
    }
    return await this.loadWasmValue(
      false,
      (result) => result.value,
      `[].slice.call(new Uint8Array(memories[0].buffer, ${Number(message.offset)}, ${Number(message.length)}))`,
      message.stopId,
      port
    );
  }
  convertWasmValue(valueClass, index) {
    return (obj) => {
      if (obj.type === "undefined") {
        return;
      }
      if (obj.type !== "object" || obj.subtype !== "wasmvalue") {
        return this.status.E_FAILED("Bad object type");
      }
      const type = obj?.description;
      const value = obj.preview?.properties?.find((o) => o.name === "value")?.value ?? "";
      switch (type) {
        case "i32":
        case "f32":
        case "f64":
          return { type, value: Number(value) };
        case "i64":
          return { type, value: BigInt(value.replace(/n$/, "")) };
        case "v128":
          return { type, value };
        default:
          return { type: "reftype", valueClass, index };
      }
    };
  }
  async onGetWasmGlobal(message, port) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.GetWasmGlobal) {
      return this.status.E_BADARG("command", `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.GetWasmGlobal}`);
    }
    const global = Number(message.global);
    const result = await this.loadWasmValue(
      true,
      this.convertWasmValue("global", global),
      `globals[${global}]`,
      message.stopId,
      port
    );
    return result ?? this.status.E_BADARG("global", `No global with index ${global}`);
  }
  async onGetWasmLocal(message, port) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.GetWasmLocal) {
      return this.status.E_BADARG("command", `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.GetWasmLocal}`);
    }
    const local = Number(message.local);
    const result = await this.loadWasmValue(
      true,
      this.convertWasmValue("local", local),
      `locals[${local}]`,
      message.stopId,
      port
    );
    return result ?? this.status.E_BADARG("local", `No local with index ${local}`);
  }
  async onGetWasmOp(message, port) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.GetWasmOp) {
      return this.status.E_BADARG("command", `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.GetWasmOp}`);
    }
    const op = Number(message.op);
    const result = await this.loadWasmValue(
      true,
      this.convertWasmValue("operand", op),
      `stack[${op}]`,
      message.stopId,
      port
    );
    return result ?? this.status.E_BADARG("op", `No operand with index ${op}`);
  }
  registerRecorderExtensionEndpoint(message, sharedPort) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.RegisterRecorderExtensionPlugin) {
      return this.status.E_BADARG(
        "command",
        `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.RegisterRecorderExtensionPlugin}`
      );
    }
    if (!this.checkBlockedHosts(sharedPort)) {
      return this.status.E_FAILED("Permission denied");
    }
    const extensionOrigin = this.getExtensionOrigin(sharedPort);
    const { pluginName, mediaType, port, capabilities } = message;
    const recorderPluginManager = Extensions2.RecorderPluginManager.RecorderPluginManager.instance();
    recorderPluginManager.addPlugin(new Extensions2.RecorderExtensionEndpoint.RecorderExtensionEndpoint(
      pluginName,
      port,
      capabilities,
      extensionOrigin,
      recorderPluginManager,
      mediaType
    ));
    return this.status.OK();
  }
  onReportResourceLoad(message) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.ReportResourceLoad) {
      return this.status.E_BADARG(
        "command",
        `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.ReportResourceLoad}`
      );
    }
    const { resourceUrl, extensionId, status } = message;
    const url = resourceUrl;
    const initiator = { target: null, frameId: null, initiatorUrl: extensionId, extensionId };
    const pageResource = {
      url,
      initiator,
      errorMessage: status.errorMessage,
      success: status.success ?? null,
      size: status.size ?? null,
      duration: null
    };
    SDK3.PageResourceLoader.PageResourceLoader.instance().resourceLoadedThroughExtension(pageResource);
    return this.status.OK();
  }
  onSetFunctionRangesForScript(message, port) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.SetFunctionRangesForScript) {
      return this.status.E_BADARG(
        "command",
        `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.SetFunctionRangesForScript}`
      );
    }
    const { scriptUrl, ranges } = message;
    if (!scriptUrl || !ranges?.length) {
      return this.status.E_BADARG("command", "expected valid scriptUrl and non-empty NamedFunctionRanges");
    }
    const resource = this.lookupAllowedUISourceCode(scriptUrl, port);
    if ("error" in resource) {
      return resource.error;
    }
    const { uiSourceCode } = resource;
    if (!uiSourceCode.contentType().isScript() || !uiSourceCode.contentType().isFromSourceMap()) {
      return this.status.E_BADARG("command", `expected a source map script resource for url: ${scriptUrl}`);
    }
    try {
      Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().setFunctionRanges(uiSourceCode, ranges);
    } catch (e) {
      return this.status.E_FAILED(e);
    }
    return this.status.OK();
  }
  onShowRecorderView(message, port) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.ShowRecorderView) {
      return this.status.E_BADARG(
        "command",
        `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.ShowRecorderView}`
      );
    }
    if (this.recorderViewPortMap.get(message.id) !== port) {
      return this.status.E_FAILED("Permission denied");
    }
    Extensions2.RecorderPluginManager.RecorderPluginManager.instance().showView(message.id);
    return void 0;
  }
  onShowNetworkPanel(message) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.ShowNetworkPanel) {
      return this.status.E_BADARG(
        "command",
        `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.ShowNetworkPanel}`
      );
    }
    void Common4.Revealer.reveal(new RevealableNetworkRequestFilter(message.filter));
    return this.status.OK();
  }
  onCreateRecorderView(message, port) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.CreateRecorderView) {
      return this.status.E_BADARG(
        "command",
        `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.CreateRecorderView}`
      );
    }
    const id = message.id;
    if (this.clientObjects.has(id)) {
      return this.status.E_EXISTS(id);
    }
    if (!this.checkBlockedHosts(port)) {
      return this.status.E_FAILED("Permission denied");
    }
    const extensionOrigin = this.getExtensionOrigin(port);
    const pagePath = _ExtensionServer.expandResourcePath(extensionOrigin, message.pagePath);
    if (pagePath === void 0) {
      return this.status.E_BADARG("pagePath", "Resources paths cannot point to non-extension resources");
    }
    const onShown = () => this.notifyViewShown(id);
    const onHidden = () => this.notifyViewHidden(id);
    Extensions2.RecorderPluginManager.RecorderPluginManager.instance().registerView({
      id,
      pagePath,
      title: message.title,
      onShown,
      onHidden,
      extensionOrigin
    });
    this.recorderViewPortMap.set(id, port);
    return this.status.OK();
  }
  inspectedURLChanged(event) {
    if (!_ExtensionServer.canInspectURL(event.data.inspectedURL())) {
      this.disableExtensions();
      return;
    }
    if (event.data !== SDK3.TargetManager.TargetManager.instance().primaryPageTarget()) {
      return;
    }
    this.requests = /* @__PURE__ */ new Map();
    this.clearExtensionHeaders(event.data.inspectedURL());
    this.clearExtensionUserAgentOverride(event.data.inspectedURL());
    this.enableExtensions();
    const url = event.data.inspectedURL();
    this.postNotification(Extensions2.ExtensionAPI.PrivateAPI.Events.InspectedURLChanged, [url]);
    const extensions = this.#pendingExtensions.splice(0);
    extensions.forEach((e) => this.addExtension(e));
  }
  hasSubscribers(type) {
    return this.subscribers.has(type);
  }
  postNotification(type, args, filter, argsForExtension) {
    if (!this.extensionsEnabled) {
      return;
    }
    const subscribers = this.subscribers.get(type);
    if (!subscribers) {
      return;
    }
    for (const subscriber of subscribers) {
      if (!this.extensionEnabled(subscriber)) {
        continue;
      }
      let extension;
      if (filter || argsForExtension) {
        const origin = extensionOrigins.get(subscriber);
        extension = origin && this.registeredExtensions.get(origin);
        if (!extension || filter && !filter(extension)) {
          continue;
        }
      }
      const message = {
        command: "notify-" + type,
        arguments: extension && argsForExtension ? argsForExtension(extension) : args
      };
      subscriber.postMessage(message);
    }
  }
  onSubscribe(message, port) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.Subscribe) {
      return this.status.E_BADARG("command", `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.Subscribe}`);
    }
    const subscribers = this.subscribers.get(message.type);
    if (subscribers) {
      subscribers.add(port);
    } else {
      this.subscribers.set(message.type, /* @__PURE__ */ new Set([port]));
      const handler = this.subscriptionStartHandlers.get(message.type);
      if (handler) {
        handler();
      }
    }
    return void 0;
  }
  onUnsubscribe(message, port) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.Unsubscribe) {
      return this.status.E_BADARG("command", `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.Unsubscribe}`);
    }
    const subscribers = this.subscribers.get(message.type);
    if (!subscribers) {
      return;
    }
    subscribers.delete(port);
    if (!subscribers.size) {
      this.subscribers.delete(message.type);
      const handler = this.subscriptionStopHandlers.get(message.type);
      if (handler) {
        handler();
      }
    }
    return void 0;
  }
  onAddRequestHeaders(message, port) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.AddRequestHeaders) {
      return this.status.E_BADARG(
        "command",
        `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.AddRequestHeaders}`
      );
    }
    if (!this.checkBlockedHosts(port)) {
      return this.status.E_FAILED("Permission denied");
    }
    const id = this.getExtensionOrigin(port);
    let extensionHeaders = this.extraHeaders.get(id);
    if (!extensionHeaders) {
      extensionHeaders = /* @__PURE__ */ new Map();
      this.extraHeaders.set(id, extensionHeaders);
    }
    for (const name in message.headers) {
      extensionHeaders.set(name, message.headers[name]);
    }
    this.syncExtraHeaders();
    return void 0;
  }
  getExtensionOrigin(port) {
    const origin = extensionOrigins.get(port);
    if (!origin) {
      throw new Error("Received a message from an unregistered extension");
    }
    return origin;
  }
  static extensionIdFromOrigin(extensionOrigin) {
    const url = Common4.ParsedURL.ParsedURL.fromString(extensionOrigin);
    if (url?.scheme === "chrome-extension" && url.host) {
      return url.host;
    }
    const sanitized = Platform2.StringUtilities.sanitizeIdentifier(extensionOrigin);
    return sanitized || "unknown";
  }
  getExtensionId(port) {
    return _ExtensionServer.extensionIdFromOrigin(this.getExtensionOrigin(port));
  }
  onCreatePanel(message, port) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.CreatePanel) {
      return this.status.E_BADARG("command", `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.CreatePanel}`);
    }
    const id = message.id;
    if (this.clientObjects.has(id) || UI6.InspectorView.InspectorView.instance().hasPanel(id)) {
      return this.status.E_EXISTS(id);
    }
    const page = _ExtensionServer.expandResourcePath(this.getExtensionOrigin(port), message.page);
    if (page === void 0) {
      return this.status.E_BADARG("page", "Resources paths cannot point to non-extension resources");
    }
    let persistentId = this.getExtensionOrigin(port) + message.title;
    persistentId = persistentId.replace(/\s|:\d+/g, "");
    const panelView = new ExtensionServerPanelView(
      persistentId,
      i18n9.i18n.lockedString(message.title),
      new ExtensionPanel(this, persistentId, id, page)
    );
    this.clientObjects.set(id, panelView);
    UI6.InspectorView.InspectorView.instance().addPanel(panelView);
    return this.status.OK();
  }
  onShowPanel(message) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.ShowPanel) {
      return this.status.E_BADARG("command", `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.ShowPanel}`);
    }
    let panelViewId = message.id;
    const panelView = this.clientObjects.get(message.id);
    if (panelView && panelView instanceof ExtensionServerPanelView) {
      panelViewId = panelView.viewId();
    }
    void UI6.InspectorView.InspectorView.instance().showPanel(panelViewId);
    return void 0;
  }
  onCreateToolbarButton(message, port) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.CreateToolbarButton) {
      return this.status.E_BADARG(
        "command",
        `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.CreateToolbarButton}`
      );
    }
    const panelView = this.clientObjects.get(message.panel);
    if (!panelView || !(panelView instanceof ExtensionServerPanelView)) {
      return this.status.E_NOTFOUND(message.panel);
    }
    const resourcePath = _ExtensionServer.expandResourcePath(this.getExtensionOrigin(port), message.icon);
    if (resourcePath === void 0) {
      return this.status.E_BADARG("icon", "Resources paths cannot point to non-extension resources");
    }
    const button = new ExtensionButton(this, message.id, resourcePath, message.tooltip, message.disabled);
    this.clientObjects.set(message.id, button);
    void panelView.widget().then(appendButton);
    function appendButton(panel) {
      panel.addToolbarItem(button.toolbarButton());
    }
    return this.status.OK();
  }
  onUpdateButton(message, port) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.UpdateButton) {
      return this.status.E_BADARG("command", `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.UpdateButton}`);
    }
    const button = this.clientObjects.get(message.id);
    if (!button || !(button instanceof ExtensionButton)) {
      return this.status.E_NOTFOUND(message.id);
    }
    const resourcePath = message.icon && _ExtensionServer.expandResourcePath(this.getExtensionOrigin(port), message.icon);
    if (message.icon && resourcePath === void 0) {
      return this.status.E_BADARG("icon", "Resources paths cannot point to non-extension resources");
    }
    button.update(resourcePath, message.tooltip, message.disabled);
    return this.status.OK();
  }
  onCreateSidebarPane(message, port) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.CreateSidebarPane) {
      return this.status.E_BADARG(
        "command",
        `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.CreateSidebarPane}`
      );
    }
    const id = message.id;
    const sidebar = new ExtensionSidebarPane(
      this,
      message.panel,
      i18n9.i18n.lockedString(message.title),
      id,
      this.getExtensionId(port)
    );
    this.#sidebarPanes.push(sidebar);
    this.clientObjects.set(id, sidebar);
    this.dispatchEventToListeners("SidebarPaneAdded" /* SidebarPaneAdded */, sidebar);
    return this.status.OK();
  }
  sidebarPanes() {
    return this.#sidebarPanes;
  }
  onSetSidebarHeight(message) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.SetSidebarHeight) {
      return this.status.E_BADARG(
        "command",
        `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.SetSidebarHeight}`
      );
    }
    const sidebar = this.clientObjects.get(message.id);
    if (!sidebar || !(sidebar instanceof ExtensionSidebarPane)) {
      return this.status.E_NOTFOUND(message.id);
    }
    sidebar.setHeight(message.height);
    return this.status.OK();
  }
  onSetSidebarContent(message, port) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.SetSidebarContent) {
      return this.status.E_BADARG(
        "command",
        `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.SetSidebarContent}`
      );
    }
    const { requestId, id, rootTitle, expression, evaluateOptions, evaluateOnPage } = message;
    const sidebar = this.clientObjects.get(id);
    if (!sidebar || !(sidebar instanceof ExtensionSidebarPane)) {
      return this.status.E_NOTFOUND(message.id);
    }
    function callback(error) {
      const result = error ? this.status.E_FAILED(error) : this.status.OK();
      this.dispatchCallback(requestId, port, result);
    }
    if (evaluateOnPage) {
      sidebar.setExpression(expression, rootTitle, evaluateOptions, this.getExtensionOrigin(port), callback.bind(this));
      return void 0;
    }
    sidebar.setObject(message.expression, message.rootTitle, callback.bind(this));
    return void 0;
  }
  onSetSidebarPage(message, port) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.SetSidebarPage) {
      return this.status.E_BADARG("command", `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.SetSidebarPage}`);
    }
    const sidebar = this.clientObjects.get(message.id);
    if (!sidebar || !(sidebar instanceof ExtensionSidebarPane)) {
      return this.status.E_NOTFOUND(message.id);
    }
    const resourcePath = _ExtensionServer.expandResourcePath(this.getExtensionOrigin(port), message.page);
    if (resourcePath === void 0) {
      return this.status.E_BADARG("page", "Resources paths cannot point to non-extension resources");
    }
    sidebar.setPage(resourcePath);
    return void 0;
  }
  onOpenResource(message, port) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.OpenResource) {
      return this.status.E_BADARG("command", `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.OpenResource}`);
    }
    const uiSourceCode = Workspace.Workspace.WorkspaceImpl.instance().uiSourceCodeForURL(message.url);
    if (uiSourceCode) {
      if (!this.extensionAllowedOnContentProvider(uiSourceCode, port)) {
        return this.status.E_FAILED("Permission denied");
      }
      void Common4.Revealer.reveal(uiSourceCode.uiLocation(message.lineNumber, message.columnNumber));
      return this.status.OK();
    }
    if (!this.extensionAllowedOnURL(message.url, port)) {
      return this.status.E_FAILED("Permission denied");
    }
    const resource = Bindings.ResourceUtils.resourceForURL(message.url);
    if (resource) {
      void Common4.Revealer.reveal(resource);
      return this.status.OK();
    }
    const request = Logs.NetworkLog.NetworkLog.instance().requestForURL(message.url);
    if (request) {
      void Common4.Revealer.reveal(request);
      return this.status.OK();
    }
    return this.status.E_NOTFOUND(message.url);
  }
  onSetOpenResourceHandler(message, port) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.SetOpenResourceHandler) {
      return this.status.E_BADARG(
        "command",
        `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.SetOpenResourceHandler}`
      );
    }
    const extension = this.registeredExtensions.get(this.getExtensionOrigin(port));
    if (!extension) {
      throw new Error("Received a message from an unregistered extension");
    }
    let validScheme = message.urlScheme;
    if (validScheme) {
      let urlToParse;
      try {
        urlToParse = validScheme.replace(/:?(\/\/)?$/, "") + "://test";
        validScheme = new URL(urlToParse).protocol;
      } catch {
        return this.status.E_BADARG("urlScheme", "Invalid scheme");
      }
      if (Common4.ParsedURL.isPrivilegedScheme(urlToParse)) {
        return this.status.E_BADARG("urlScheme", "Scheme is forbidden");
      }
    }
    const extensionOrigin = this.getExtensionOrigin(port);
    const { name } = extension;
    const registration = {
      title: name,
      origin: extensionOrigin,
      scheme: validScheme,
      handler: this.handleOpenURL.bind(this, port),
      shouldHandleOpenResource: (url, schemes) => Components.Linkifier.Linkifier.shouldHandleOpenResource(validScheme || null, url, schemes)
    };
    if (message.handlerPresent) {
      Components.Linkifier.Linkifier.registerLinkHandler(registration);
    } else {
      Components.Linkifier.Linkifier.unregisterLinkHandler(registration);
    }
    return void 0;
  }
  onSetThemeChangeHandler(message, port) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.SetThemeChangeHandler) {
      return this.status.E_BADARG(
        "command",
        `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.SetThemeChangeHandler}`
      );
    }
    const extensionOrigin = this.getExtensionOrigin(port);
    const extension = this.registeredExtensions.get(extensionOrigin);
    if (!extension) {
      throw new Error("Received a message from an unregistered extension");
    }
    if (message.handlerPresent) {
      this.themeChangeHandlers.set(extensionOrigin, port);
    } else {
      this.themeChangeHandlers.delete(extensionOrigin);
    }
    return void 0;
  }
  handleOpenURL(port, contentProviderOrUrl, lineNumber, columnNumber) {
    let resource;
    let isAllowed;
    if (typeof contentProviderOrUrl !== "string") {
      resource = this.makeResource(contentProviderOrUrl);
      isAllowed = this.extensionAllowedOnContentProvider(contentProviderOrUrl, port);
    } else {
      const url = contentProviderOrUrl;
      resource = { url, type: Common4.ResourceType.resourceTypes.Other.name() };
      isAllowed = this.extensionAllowedOnURL(url, port);
    }
    if (isAllowed) {
      port.postMessage({
        command: "open-resource",
        resource,
        lineNumber: lineNumber ? lineNumber + 1 : void 0,
        columnNumber: columnNumber ? columnNumber + 1 : void 0
      });
    }
  }
  getRegisteredExtension(portOrExtension) {
    if (portOrExtension instanceof RegisteredExtension) {
      return portOrExtension;
    }
    const origin = extensionOrigins.get(portOrExtension);
    return origin ? this.registeredExtensions.get(origin) : void 0;
  }
  extensionAllowedOnURL(url, portOrExtension) {
    const extension = this.getRegisteredExtension(portOrExtension);
    return Boolean(extension?.isAllowedOnTarget(url));
  }
  extensionAllowedOnScript(script, portOrExtension) {
    if (!this.extensionAllowedOnTarget(script.target(), portOrExtension)) {
      return false;
    }
    const isSyntheticWasmURL = (url) => script.isWasm() && Common4.ParsedURL.schemeIs(url, "wasm:");
    const embedderName = script.embedderName();
    if (embedderName && URL.canParse(embedderName) && !isSyntheticWasmURL(embedderName) && !this.extensionAllowedOnURL(embedderName, portOrExtension)) {
      return false;
    }
    const contentURL = script.contentURL();
    if (script.hasSourceURL || !contentURL || isSyntheticWasmURL(contentURL)) {
      return true;
    }
    return this.extensionAllowedOnURL(contentURL, portOrExtension);
  }
  /**
   * Local Overrides files live in `<overrides>/<host>/...`. Their PersistenceBinding to the network
   * UISourceCode can be missing (not bound yet, already unbound, or a `.headers` file), so also check
   * the host from the path. The scheme isn't stored in the path, so both http and https must be allowed.
   */
  extensionAllowedOnOverrideFile(uiSourceCode, portOrExtension) {
    if (!Root.DevToolsContext.globalInstance().has(Persistence.NetworkPersistenceManager.NetworkPersistenceManager)) {
      return true;
    }
    const host = Persistence.NetworkPersistenceManager.NetworkPersistenceManager.instance().hostForOverrideFile(uiSourceCode);
    if (host === null || host === "file:") {
      return true;
    }
    if (!host) {
      return false;
    }
    return ["http", "https"].every((scheme) => this.extensionAllowedOnURL(
      `${scheme}://${host}/`,
      portOrExtension
    ));
  }
  /**
   * Slightly more permissive as {@link extensionAllowedOnURL}: This method also permits
   * UISourceCodes that originate from a {@link SDK.Script.Script} with a sourceURL magic comment as
   * long as the corresponding target and the embedder name (if it is a URL) are permitted.
   */
  extensionAllowedOnContentProvider(contentProvider, portOrExtension, checkPersistence = true) {
    if (contentProvider instanceof Workspace.UISourceCode.UISourceCode) {
      if (!this.isAttachedUISourceCode(contentProvider)) {
        return false;
      }
      if (checkPersistence && Root.DevToolsContext.globalInstance().has(Persistence.Persistence.PersistenceImpl)) {
        const binding = Persistence.Persistence.PersistenceImpl.instance().binding(contentProvider);
        if (binding && binding.fileSystem === contentProvider && binding.network !== contentProvider && !this.extensionAllowedOnContentProvider(binding.network, portOrExtension, false)) {
          return false;
        }
      }
      if (!this.extensionAllowedOnOverrideFile(contentProvider, portOrExtension)) {
        return false;
      }
      const debuggerSourceMapURLs = Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().sourceMapURLsForUISourceCode(
        contentProvider
      );
      const cssSourceMapURLs = Bindings.CSSWorkspaceBinding.CSSWorkspaceBinding.instance().sourceMapURLsForUISourceCode(contentProvider);
      const cssCompiledURLs = Bindings.SASSSourceMapping.SASSSourceMapping.uiSourceOrigin(contentProvider);
      const sourceMapURLs = [...debuggerSourceMapURLs, ...cssSourceMapURLs, ...cssCompiledURLs];
      if (sourceMapURLs.some((url) => !this.extensionAllowedOnURL(url, portOrExtension))) {
        return false;
      }
      const scripts = Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().scriptsForUISourceCode(contentProvider);
      if (scripts.length > 0) {
        if (!scripts.every((script) => this.extensionAllowedOnScript(script, portOrExtension))) {
          return false;
        }
        if (contentProvider.contentType() === Common4.ResourceType.resourceTypes.Script) {
          const uiSourceCodeTarget = Bindings.NetworkProject.NetworkProject.targetForUISourceCode(contentProvider) ?? void 0;
          return !uiSourceCodeTarget || this.extensionAllowedOnTarget(uiSourceCodeTarget, portOrExtension);
        }
      } else if (contentProvider.project().isServiceProject() || contentProvider.contentType() === Common4.ResourceType.resourceTypes.Script && Bindings.NetworkProject.NetworkProject.isSourceURLSynthesized(contentProvider)) {
        return false;
      }
    }
    if (!this.extensionAllowedOnURL(contentProvider.contentURL(), portOrExtension)) {
      return false;
    }
    let target;
    if (contentProvider instanceof SDK3.NetworkRequest.NetworkRequest) {
      target = SDK3.NetworkManager.NetworkManager.forRequest(contentProvider)?.target();
    } else if (contentProvider instanceof SDK3.Resource.Resource) {
      target = contentProvider.frame()?.resourceTreeModel().target();
    } else if (contentProvider instanceof Workspace.UISourceCode.UISourceCode) {
      target = Bindings.NetworkProject.NetworkProject.targetForUISourceCode(contentProvider) ?? void 0;
    }
    return !target || this.extensionAllowedOnTarget(target, portOrExtension);
  }
  /**
   * This method prefers returning 'Permission denied' errors if restricted resources are not found,
   * rather then NOTFOUND. This prevents extensions from being able to fish for restricted resources.
   */
  lookupAllowedUISourceCode(url, port) {
    const uiSourceCode = Workspace.Workspace.WorkspaceImpl.instance().uiSourceCodeForURL(url);
    if (!uiSourceCode && !this.extensionAllowedOnURL(url, port)) {
      return { error: this.status.E_FAILED("Permission denied") };
    }
    if (!uiSourceCode) {
      return { error: this.status.E_NOTFOUND(url) };
    }
    if (!this.extensionAllowedOnContentProvider(uiSourceCode, port)) {
      return { error: this.status.E_FAILED("Permission denied") };
    }
    return { uiSourceCode };
  }
  extensionAllowedOnTarget(target, portOrExtension) {
    if (!target) {
      return false;
    }
    const url = target.inspectedURL() || target.targetInfo()?.url;
    if (!url) {
      return false;
    }
    return this.extensionAllowedOnURL(url, portOrExtension);
  }
  /**
   * Checks whether the extension associated with the port is registered and has
   * no enterprise runtime_blocked_hosts restrictions. Returns true if permitted,
   * false if blocked or if the extension is not registered.
   */
  checkBlockedHosts(port) {
    const origin = extensionOrigins.get(port);
    const extension = origin && this.registeredExtensions.get(origin);
    return Boolean(extension && extension.hostsPolicy.runtimeBlockedHosts.length === 0);
  }
  onReload(message, port) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.Reload) {
      return this.status.E_BADARG("command", `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.Reload}`);
    }
    const options = message.options || {};
    let injectedScript;
    if (options.injectedScript) {
      injectedScript = "(function(){" + options.injectedScript + "})()";
    }
    const target = SDK3.TargetManager.TargetManager.instance().primaryPageTarget();
    if (!target) {
      return this.status.OK();
    }
    const resourceTreeModel = target.model(SDK3.ResourceTreeModel.ResourceTreeModel);
    if (!this.extensionAllowedOnTarget(target, port)) {
      return this.status.E_FAILED("Permission denied");
    }
    const userAgent = typeof options.userAgent === "string" ? options.userAgent : "";
    const extensionOrigin = this.getExtensionOrigin(port);
    if (userAgent) {
      if (!this.checkBlockedHosts(port)) {
        return this.status.E_FAILED("Permission denied");
      }
      SDK3.NetworkManager.MultitargetNetworkManager.instance().setUserAgentOverride(userAgent, null);
      this.userAgentOverrideOwner = extensionOrigin;
    } else if (this.userAgentOverrideOwner === extensionOrigin) {
      this.userAgentOverrideOwner = null;
      SDK3.NetworkManager.MultitargetNetworkManager.instance().setUserAgentOverride("", null);
    }
    resourceTreeModel?.reloadPage(Boolean(options.ignoreCache), injectedScript);
    return this.status.OK();
  }
  onEvaluateOnInspectedPage(message, port) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.EvaluateOnInspectedPage) {
      return this.status.E_BADARG(
        "command",
        `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.EvaluateOnInspectedPage}`
      );
    }
    const { requestId, expression, evaluateOptions } = message;
    function callback(error, object, wasThrown) {
      let result;
      if (error || !object) {
        result = this.status.E_PROTOCOLERROR(error?.toString());
      } else if (wasThrown) {
        result = { isException: true, value: object.description };
      } else {
        result = { value: object.value };
      }
      this.dispatchCallback(requestId, port, result);
    }
    return this.evaluate(expression, true, true, evaluateOptions, this.getExtensionOrigin(port), callback.bind(this));
  }
  sanitizeHarEntry(entry, extension) {
    const baseURL = entry.request.url;
    const isBlocked = (url) => {
      if (!url) {
        return false;
      }
      try {
        const absoluteURL = new URL(url, baseURL).toString();
        return !extension.isAllowedOnTarget(absoluteURL);
      } catch {
        return true;
      }
    };
    let initiator = entry._initiator;
    if (entry._initiator) {
      if (isBlocked(entry._initiator.url)) {
        initiator = null;
      } else {
        let stack = entry._initiator.stack;
        while (stack) {
          if (stack.callFrames.some((f) => isBlocked(f.url))) {
            initiator = null;
            break;
          }
          stack = stack.parent;
        }
      }
    }
    const headerReferencesBlockedURL = (header) => {
      const name = header.name.toLowerCase();
      if (name === "location" || name === "content-location") {
        return isBlocked(header.value);
      }
      if (name === "refresh") {
        const match = header.value.match(/;\s*url\s*=\s*(.+)$/i);
        return isBlocked(match?.[1]?.trim());
      }
      if (name === "link") {
        const urls = [...header.value.matchAll(/<([^>]+)>/g)].map((m) => m[1]);
        return urls.some((url) => isBlocked(url));
      }
      return false;
    };
    const headers = entry.response.headers.filter((header) => !headerReferencesBlockedURL(header));
    const redirectURL = isBlocked(entry.response.redirectURL) ? "" : entry.response.redirectURL;
    if (initiator === entry._initiator && headers.length === entry.response.headers.length && redirectURL === entry.response.redirectURL) {
      return entry;
    }
    return { ...entry, _initiator: initiator, response: { ...entry.response, headers, redirectURL } };
  }
  async onGetHAR(message, port) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.GetHAR) {
      return this.status.E_BADARG("command", `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.GetHAR}`);
    }
    const requests = Logs.NetworkLog.NetworkLog.instance().requests().filter((r) => this.extensionAllowedOnContentProvider(r, port));
    const harLog = await HAR.Log.Log.build(requests, { sanitize: false });
    const extension = this.registeredExtensions.get(this.getExtensionOrigin(port));
    if (!extension) {
      return this.status.E_FAILED("Extension disconnected");
    }
    for (let i = 0; i < harLog.entries.length; ++i) {
      harLog.entries[i]._requestId = this.requestId(requests[i]);
    }
    harLog.entries = harLog.entries.map((entry) => this.sanitizeHarEntry(entry, extension));
    return harLog;
  }
  makeResource(contentProvider) {
    let buildId = void 0;
    if (contentProvider instanceof Workspace.UISourceCode.UISourceCode) {
      buildId = Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().scriptsForUISourceCode(contentProvider).find((script) => Boolean(script.buildId))?.buildId ?? void 0;
    }
    return { url: contentProvider.contentURL(), type: contentProvider.contentType().name(), buildId };
  }
  onGetPageResources(_message, port) {
    const resources = /* @__PURE__ */ new Map();
    function pushResourceData(contentProvider) {
      if (!resources.has(contentProvider.contentURL()) && this.extensionAllowedOnContentProvider(contentProvider, port)) {
        resources.set(contentProvider.contentURL(), this.makeResource(contentProvider));
      }
      return false;
    }
    let uiSourceCodes = Workspace.Workspace.WorkspaceImpl.instance().uiSourceCodesForProjectType(
      Workspace.Workspace.projectTypes.Network
    );
    uiSourceCodes = uiSourceCodes.concat(Workspace.Workspace.WorkspaceImpl.instance().uiSourceCodesForProjectType(
      Workspace.Workspace.projectTypes.ContentScripts
    ));
    uiSourceCodes.forEach(pushResourceData.bind(this));
    for (const resourceTreeModel of SDK3.TargetManager.TargetManager.instance().models(
      SDK3.ResourceTreeModel.ResourceTreeModel
    )) {
      if (this.extensionAllowedOnTarget(resourceTreeModel.target(), port)) {
        resourceTreeModel.forAllResources(pushResourceData.bind(this));
      }
    }
    return [...resources.values()];
  }
  async getResourceContent(contentProvider, message, port) {
    if (!this.extensionAllowedOnContentProvider(contentProvider, port)) {
      this.dispatchCallback(message.requestId, port, this.status.E_FAILED("Permission denied"));
      return void 0;
    }
    const contentData = await contentProvider.requestContentData();
    if (TextUtils.ContentData.ContentData.isError(contentData)) {
      this.dispatchCallback(message.requestId, port, { encoding: "", content: null });
      return;
    }
    const encoding = !contentData.isTextContent ? "base64" : "";
    const content = contentData.isTextContent ? contentData.text : contentData.base64;
    this.dispatchCallback(message.requestId, port, { encoding, content });
  }
  onGetRequestContent(message, port) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.GetRequestContent) {
      return this.status.E_BADARG(
        "command",
        `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.GetRequestContent}`
      );
    }
    const request = this.requestById(message.id);
    if (!request) {
      return this.status.E_NOTFOUND(message.id);
    }
    void this.getResourceContent(request, message, port);
    return void 0;
  }
  onGetResourceContent(message, port) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.GetResourceContent) {
      return this.status.E_BADARG(
        "command",
        `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.GetResourceContent}`
      );
    }
    const url = message.url;
    const contentProvider = Workspace.Workspace.WorkspaceImpl.instance().uiSourceCodeForURL(url) || Bindings.ResourceUtils.resourceForURL(url);
    if (!contentProvider) {
      return this.status.E_NOTFOUND(url);
    }
    void this.getResourceContent(contentProvider, message, port);
    return void 0;
  }
  onAttachSourceMapToResource(message, port) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.AttachSourceMapToResource) {
      return this.status.E_BADARG(
        "command",
        `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.GetResourceContent}`
      );
    }
    if (!message.sourceMapURL) {
      return this.status.E_FAILED("Expected a source map URL but got null");
    }
    const resource = this.lookupAllowedUISourceCode(message.contentUrl, port);
    if ("error" in resource) {
      return resource.error;
    }
    const debuggerBindingsInstance = Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance();
    const scriptFiles = debuggerBindingsInstance.scriptsForUISourceCode(resource.uiSourceCode);
    if (scriptFiles.length > 0) {
      for (const script of scriptFiles) {
        const resourceFile = debuggerBindingsInstance.scriptFile(resource.uiSourceCode, script.debuggerModel);
        resourceFile?.addSourceMapURL(
          message.sourceMapURL,
          SDK3.SourceMap.SourceMapProvenance.EXTENSION
        );
      }
    }
    return this.status.OK();
  }
  onSetResourceContent(message, port) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.SetResourceContent) {
      return this.status.E_BADARG(
        "command",
        `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.SetResourceContent}`
      );
    }
    const { url, requestId, content, commit } = message;
    function callbackWrapper(error) {
      const response = error ? this.status.E_FAILED(error) : this.status.OK();
      this.dispatchCallback(requestId, port, response);
    }
    const resource = this.lookupAllowedUISourceCode(url, port);
    if ("error" in resource) {
      return resource.error;
    }
    const { uiSourceCode } = resource;
    if (!uiSourceCode.contentType().isDocumentOrScriptOrStyleSheet()) {
      const resource2 = SDK3.ResourceTreeModel.ResourceTreeModel.resourceForURL(
        SDK3.TargetManager.TargetManager.instance(),
        url
      );
      if (!resource2) {
        return this.status.E_NOTFOUND(url);
      }
      return this.status.E_NOTSUPPORTED("Resource is not editable");
    }
    uiSourceCode.setWorkingCopy(content);
    if (commit) {
      uiSourceCode.commitWorkingCopy();
    }
    callbackWrapper.call(this, null);
    return void 0;
  }
  requestId(request) {
    const requestId = this.requestIds.get(request);
    if (requestId === void 0) {
      const newId = ++this.lastRequestId;
      this.requestIds.set(request, newId);
      this.requests.set(newId, request);
      return newId;
    }
    return requestId;
  }
  requestById(id) {
    return this.requests.get(id);
  }
  onForwardKeyboardEvent(message) {
    if (message.command !== Extensions2.ExtensionAPI.PrivateAPI.Commands.ForwardKeyboardEvent) {
      return this.status.E_BADARG(
        "command",
        `expected ${Extensions2.ExtensionAPI.PrivateAPI.Commands.ForwardKeyboardEvent}`
      );
    }
    if (!Array.isArray(message.entries)) {
      return this.status.E_BADARG("entries", "expected array");
    }
    const globalShortcutKeys = new Set(UI6.ShortcutRegistry.ShortcutRegistry.instance().globalShortcutKeys());
    const validEvents = [];
    for (const entry of message.entries) {
      if (!entry || typeof entry !== "object") {
        return this.status.E_BADARG("entries", "expected object");
      }
      if (entry.eventType !== "keydown") {
        return this.status.E_BADARG("eventType", 'expected "keydown"');
      }
      if (typeof entry.key !== "string") {
        return this.status.E_BADARGTYPE("key", typeof entry.key, "string");
      }
      if (typeof entry.code !== "string") {
        return this.status.E_BADARGTYPE("code", typeof entry.code, "string");
      }
      if (typeof entry.keyCode !== "number" || !Number.isFinite(entry.keyCode)) {
        return this.status.E_BADARGTYPE("keyCode", typeof entry.keyCode, "number");
      }
      if (typeof entry.location !== "number" || !Number.isFinite(entry.location)) {
        return this.status.E_BADARGTYPE("location", typeof entry.location, "number");
      }
      if (typeof entry.ctrlKey !== "boolean") {
        return this.status.E_BADARGTYPE("ctrlKey", typeof entry.ctrlKey, "boolean");
      }
      if (typeof entry.altKey !== "boolean") {
        return this.status.E_BADARGTYPE("altKey", typeof entry.altKey, "boolean");
      }
      if (typeof entry.shiftKey !== "boolean") {
        return this.status.E_BADARGTYPE("shiftKey", typeof entry.shiftKey, "boolean");
      }
      if (typeof entry.metaKey !== "boolean") {
        return this.status.E_BADARGTYPE("metaKey", typeof entry.metaKey, "boolean");
      }
      let keyCode = entry.keyCode;
      if (!keyCode && entry.key === Platform2.KeyboardUtilities.ESCAPE_KEY) {
        keyCode = 27;
      }
      if (!Number.isInteger(keyCode) || keyCode < 0 || keyCode > 255) {
        return this.status.E_BADARG("keyCode", "invalid keyCode");
      }
      let modifiers = 0;
      if (entry.shiftKey) {
        modifiers |= UI6.KeyboardShortcut.Modifiers.Shift.value;
      }
      if (entry.ctrlKey) {
        modifiers |= UI6.KeyboardShortcut.Modifiers.Ctrl.value;
      }
      if (entry.altKey) {
        modifiers |= UI6.KeyboardShortcut.Modifiers.Alt.value;
      }
      if (entry.metaKey) {
        modifiers |= UI6.KeyboardShortcut.Modifiers.Meta.value;
      }
      const keyCombination = keyCode & 255 | modifiers << 8;
      if (!globalShortcutKeys.has(keyCombination)) {
        return this.status.E_BADARG("entries", "unexpected shortcut key");
      }
      const event = new window.KeyboardEvent(entry.eventType, {
        key: entry.key,
        code: entry.code,
        keyCode,
        location: entry.location,
        ctrlKey: entry.ctrlKey,
        altKey: entry.altKey,
        shiftKey: entry.shiftKey,
        metaKey: entry.metaKey
      });
      validEvents.push({ event, keyCode });
    }
    for (const { event, keyCode } of validEvents) {
      event.__keyCode = keyCode;
      document.dispatchEvent(event);
    }
    return void 0;
  }
  onForwardKeyboardEventForTest(message) {
    return this.onForwardKeyboardEvent(message);
  }
  dispatchCallback(requestId, port, result) {
    if (requestId) {
      port.postMessage({ command: "callback", requestId, result });
    }
  }
  initExtensions() {
    this.registerAutosubscriptionHandler(
      Extensions2.ExtensionAPI.PrivateAPI.Events.ResourceAdded,
      Workspace.Workspace.WorkspaceImpl.instance(),
      Workspace.Workspace.Events.UISourceCodeAdded,
      this.notifyResourceAdded
    );
    this.registerAutosubscriptionTargetManagerHandler(
      Extensions2.ExtensionAPI.PrivateAPI.Events.NetworkRequestFinished,
      SDK3.NetworkManager.NetworkManager,
      SDK3.NetworkManager.Events.RequestFinished,
      this.notifyRequestFinished
    );
    function onElementsSubscriptionStarted() {
      UI6.Context.Context.instance().addFlavorChangeListener(
        SDK3.DOMModel.DOMNode,
        this.notifyElementsSelectionChanged,
        this
      );
    }
    function onElementsSubscriptionStopped() {
      UI6.Context.Context.instance().removeFlavorChangeListener(
        SDK3.DOMModel.DOMNode,
        this.notifyElementsSelectionChanged,
        this
      );
    }
    this.registerSubscriptionHandler(
      Extensions2.ExtensionAPI.PrivateAPI.Events.PanelObjectSelected + "elements",
      onElementsSubscriptionStarted.bind(this),
      onElementsSubscriptionStopped.bind(this)
    );
    this.registerResourceContentCommittedHandler(this.notifyUISourceCodeContentCommitted);
    SDK3.TargetManager.TargetManager.instance().addEventListener(
      SDK3.TargetManager.Events.INSPECTED_URL_CHANGED,
      this.inspectedURLChanged,
      this
    );
    SDK3.NetworkManager.MultitargetNetworkManager.instance().addEventListener(
      SDK3.NetworkManager.MultitargetNetworkManager.Events.USER_AGENT_CHANGED,
      this.#onUserAgentChanged,
      this
    );
  }
  isAttachedUISourceCode(uiSourceCode) {
    return uiSourceCode.project().uiSourceCodeForURL(uiSourceCode.url()) === uiSourceCode;
  }
  notifyResourceAdded(event) {
    const uiSourceCode = event.data;
    this.postNotification(
      Extensions2.ExtensionAPI.PrivateAPI.Events.ResourceAdded,
      [this.makeResource(uiSourceCode)],
      (extension) => this.extensionAllowedOnContentProvider(uiSourceCode, extension)
    );
  }
  notifyUISourceCodeContentCommitted(event) {
    const { uiSourceCode, content } = event.data;
    this.postNotification(
      Extensions2.ExtensionAPI.PrivateAPI.Events.ResourceContentCommitted,
      [this.makeResource(uiSourceCode), content],
      (extension) => this.extensionAllowedOnContentProvider(uiSourceCode, extension)
    );
  }
  async notifyRequestFinished(event) {
    if (!this.extensionsEnabled) {
      return;
    }
    if (!this.subscribers.has(Extensions2.ExtensionAPI.PrivateAPI.Events.NetworkRequestFinished)) {
      return;
    }
    const request = event.data;
    const entry = await HAR.Log.Entry.build(request, { sanitize: false });
    const networkManager = SDK3.NetworkManager.NetworkManager.forRequest(request);
    this.postNotification(
      Extensions2.ExtensionAPI.PrivateAPI.Events.NetworkRequestFinished,
      [this.requestId(request), entry],
      (extension) => extension.isAllowedOnTarget(entry.request.url) && this.extensionAllowedOnTarget(networkManager?.target(), extension),
      (extension) => [this.requestId(request), this.sanitizeHarEntry(entry, extension)]
    );
  }
  notifyElementsSelectionChanged() {
    this.postNotification(Extensions2.ExtensionAPI.PrivateAPI.Events.PanelObjectSelected + "elements", []);
  }
  sourceSelectionChanged(uiSourceCode, range, displayedUISourceCode) {
    this.postNotification(
      Extensions2.ExtensionAPI.PrivateAPI.Events.PanelObjectSelected + "sources",
      [{
        startLine: range.startLine,
        startColumn: range.startColumn,
        endLine: range.endLine,
        endColumn: range.endColumn,
        url: uiSourceCode.url()
      }],
      (extension) => this.extensionAllowedOnContentProvider(uiSourceCode, extension) && (!displayedUISourceCode || this.extensionAllowedOnContentProvider(displayedUISourceCode, extension))
    );
  }
  setInspectedTabId(event) {
    const oldId = this.inspectedTabId;
    this.inspectedTabId = event.data;
    if (oldId === null) {
      this.initializeExtensions();
    }
  }
  addExtensionFrame(extensionInfo) {
    if (this.#framesWidget.isHidden()) {
      this.#framesWidget.markAsRoot();
      this.#framesWidget.show(document.body);
    }
    this.#framesWidget.addFrame(extensionInfo);
  }
  addExtension(extensionInfo) {
    const startPage = extensionInfo.startPage;
    const inspectedURL = SDK3.TargetManager.TargetManager.instance().primaryPageTarget()?.inspectedURL() ?? "";
    if (inspectedURL === "") {
      this.#pendingExtensions.push(extensionInfo);
      return;
    }
    if (!_ExtensionServer.canInspectURL(inspectedURL)) {
      this.disableExtensions();
    }
    if (!this.extensionsEnabled) {
      this.#pendingExtensions.push(extensionInfo);
      return;
    }
    const hostsPolicy = HostsPolicy.create(extensionInfo.hostsPolicy);
    if (!hostsPolicy) {
      return;
    }
    try {
      const startPageURL = new URL(startPage);
      const extensionOrigin = startPageURL.origin;
      const name = extensionInfo.name || `Extension ${extensionOrigin}`;
      const extensionRegistration = new RegisteredExtension(extensionOrigin, name, hostsPolicy, Boolean(extensionInfo.allowFileAccess));
      if (!extensionRegistration.isAllowedOnTarget(inspectedURL)) {
        this.#pendingExtensions.push(extensionInfo);
        return;
      }
      if (!this.registeredExtensions.get(extensionOrigin)) {
        const injectedAPI = self.buildExtensionAPIInjectedScript(
          extensionInfo,
          this.inspectedTabId,
          ThemeSupport.ThemeSupport.instance().themeName(),
          UI6.ShortcutRegistry.ShortcutRegistry.instance().globalShortcutKeys(),
          _ExtensionServer.instance().extensionAPITestHook
        );
        Host4.InspectorFrontendHost.InspectorFrontendHostInstance.setInjectedScriptForOrigin(
          extensionOrigin,
          injectedAPI
        );
        this.registeredExtensions.set(extensionOrigin, extensionRegistration);
      }
      this.addExtensionFrame(extensionInfo);
    } catch (e) {
      console.error("Failed to initialize extension " + startPage + ":" + e);
      return false;
    }
    return true;
  }
  registerExtension(origin, port) {
    if (!this.registeredExtensions.has(origin)) {
      if (origin !== window.location.origin) {
        console.error("Ignoring unauthorized client request from " + origin);
      }
      return;
    }
    extensionOrigins.set(port, origin);
    port.addEventListener("message", this.onmessage.bind(this), false);
    port.start();
  }
  onWindowMessage = (event) => {
    if (event.data === "registerExtension") {
      this.registerExtension(event.origin, event.ports[0]);
    }
  };
  extensionEnabled(port) {
    if (!this.extensionsEnabled) {
      return false;
    }
    const origin = extensionOrigins.get(port);
    if (!origin) {
      return false;
    }
    const extension = this.registeredExtensions.get(origin);
    if (!extension) {
      return false;
    }
    return extension.isAllowedOnTarget();
  }
  async onmessage(event) {
    const message = event.data;
    let result;
    const port = event.currentTarget;
    const handler = this.handlers.get(message.command);
    if (!handler) {
      result = this.status.E_NOTSUPPORTED(message.command);
    } else if (!this.extensionEnabled(port)) {
      result = this.status.E_FAILED("Permission denied");
    } else {
      try {
        result = await handler(message, event.target);
      } catch (e) {
        result = this.status.E_FAILED(e.message);
      }
    }
    if (result && message.requestId) {
      this.dispatchCallback(message.requestId, event.target, result);
    }
  }
  registerHandler(command, callback) {
    console.assert(Boolean(command));
    this.handlers.set(command, callback);
  }
  registerSubscriptionHandler(eventTopic, onSubscribeFirst, onUnsubscribeLast) {
    this.subscriptionStartHandlers.set(eventTopic, onSubscribeFirst);
    this.subscriptionStopHandlers.set(eventTopic, onUnsubscribeLast);
  }
  registerAutosubscriptionHandler(eventTopic, eventTarget, frontendEventType, handler) {
    this.registerSubscriptionHandler(
      eventTopic,
      () => eventTarget.addEventListener(frontendEventType, handler, this),
      () => eventTarget.removeEventListener(frontendEventType, handler, this)
    );
  }
  registerAutosubscriptionTargetManagerHandler(eventTopic, modelClass, frontendEventType, handler) {
    this.registerSubscriptionHandler(
      eventTopic,
      () => SDK3.TargetManager.TargetManager.instance().addModelListener(
        modelClass,
        frontendEventType,
        handler,
        this,
        { scoped: true }
      ),
      () => SDK3.TargetManager.TargetManager.instance().removeModelListener(
        modelClass,
        frontendEventType,
        handler,
        this
      )
    );
  }
  registerResourceContentCommittedHandler(handler) {
    function addFirstEventListener() {
      Workspace.Workspace.WorkspaceImpl.instance().addEventListener(
        Workspace.Workspace.Events.WorkingCopyCommittedByUser,
        handler,
        this
      );
      Workspace.Workspace.WorkspaceImpl.instance().setHasResourceContentTrackingExtensions(true);
    }
    function removeLastEventListener() {
      Workspace.Workspace.WorkspaceImpl.instance().setHasResourceContentTrackingExtensions(false);
      Workspace.Workspace.WorkspaceImpl.instance().removeEventListener(
        Workspace.Workspace.Events.WorkingCopyCommittedByUser,
        handler,
        this
      );
    }
    this.registerSubscriptionHandler(
      Extensions2.ExtensionAPI.PrivateAPI.Events.ResourceContentCommitted,
      addFirstEventListener.bind(this),
      removeLastEventListener.bind(this)
    );
  }
  static expandResourcePath(extensionOrigin, resourcePath) {
    const strippedOrigin = new URL(extensionOrigin).origin;
    const resourceURL = new URL(Common4.ParsedURL.normalizePath(resourcePath), strippedOrigin);
    if (resourceURL.origin !== strippedOrigin) {
      return void 0;
    }
    return resourceURL.href;
  }
  evaluate(expression, exposeCommandLineAPI, returnByValue, options, securityOrigin, callback) {
    let context;
    function resolveURLToFrame(url) {
      let found = null;
      function hasMatchingURL(frame2) {
        found = frame2.url === url ? frame2 : null;
        return found;
      }
      SDK3.ResourceTreeModel.ResourceTreeModel.frames(SDK3.TargetManager.TargetManager.instance()).some(hasMatchingURL);
      return found;
    }
    options = options || {};
    let frame;
    if (options.frameURL) {
      frame = resolveURLToFrame(options.frameURL);
    } else {
      const target = SDK3.TargetManager.TargetManager.instance().primaryPageTarget();
      const resourceTreeModel = target?.model(SDK3.ResourceTreeModel.ResourceTreeModel);
      frame = resourceTreeModel?.mainFrame;
    }
    if (!frame) {
      if (options.frameURL) {
        console.warn("evaluate: there is no frame with URL " + options.frameURL);
      } else {
        console.warn("evaluate: the main frame is not yet available");
      }
      return this.status.E_NOTFOUND(options.frameURL || "<top>");
    }
    const extension = this.registeredExtensions.get(securityOrigin);
    if (!extension?.isAllowedOnTarget(frame.url)) {
      return this.status.E_FAILED("Permission denied");
    }
    let contextSecurityOrigin;
    if (options.useContentScriptContext) {
      contextSecurityOrigin = securityOrigin;
    } else if (options.scriptExecutionContext) {
      contextSecurityOrigin = options.scriptExecutionContext;
    }
    const runtimeModel = frame.resourceTreeModel().target().model(SDK3.RuntimeModel.RuntimeModel);
    const executionContexts = runtimeModel ? runtimeModel.executionContexts() : [];
    if (contextSecurityOrigin) {
      for (let i = 0; i < executionContexts.length; ++i) {
        const executionContext = executionContexts[i];
        if (executionContext.frameId === frame.id && executionContext.origin === contextSecurityOrigin && !executionContext.isDefault) {
          context = executionContext;
        }
      }
      if (!context) {
        console.warn("The JavaScript context " + contextSecurityOrigin + " was not found in the frame " + frame.url);
        return this.status.E_NOTFOUND(contextSecurityOrigin);
      }
    } else {
      for (let i = 0; i < executionContexts.length; ++i) {
        const executionContext = executionContexts[i];
        if (executionContext.frameId === frame.id && executionContext.isDefault) {
          context = executionContext;
        }
      }
      if (!context) {
        return this.status.E_FAILED(frame.url + " has no execution context");
      }
    }
    if (!extension?.isAllowedOnTarget(context.origin)) {
      return this.status.E_FAILED("Permission denied");
    }
    void context.evaluate(
      {
        expression,
        objectGroup: "extension",
        includeCommandLineAPI: exposeCommandLineAPI,
        silent: true,
        returnByValue,
        generatePreview: false
      },
      /* userGesture */
      false,
      /* awaitPromise */
      false
    ).then(onEvaluate);
    function onEvaluate(result) {
      if ("error" in result) {
        callback(result.error, null, false);
        return;
      }
      callback(null, result.object || null, Boolean(result.exceptionDetails));
    }
    return void 0;
  }
  static canInspectURL(url) {
    const parsedURL = parseCanonicalURL(url);
    if (!parsedURL) {
      return false;
    }
    if (!Common4.ParsedURL.schemeIs(parsedURL, "chrome-extension:") && !Common4.ParsedURL.schemeIs(parsedURL, "file:") && Common4.ParsedURL.isPrivilegedScheme(parsedURL)) {
      return false;
    }
    if ((window.DevToolsAPI?.getOriginsForbiddenForExtensions?.() || []).includes(parsedURL.origin)) {
      return false;
    }
    if (this.#isUrlFromChromeWebStore(parsedURL)) {
      return false;
    }
    return true;
  }
  /**
   * Tests whether a given URL is from the Chrome web store to prevent the extension server from
   * being injected. This is treated as separate from the `getOriginsForbiddenForExtensions` API because
   * DevTools might not be being run from a native origin and we still want to lock down this specific
   * origin from DevTools extensions.
   *
   * @param parsedURL The URL to check
   * @returns `true` if the URL corresponds to the Chrome web store; otherwise `false`
   */
  static #isUrlFromChromeWebStore(parsedURL) {
    if (parsedURL.protocol.startsWith("http") && parsedURL.hostname.match(/^chrome\.google\.com\.?$/) && parsedURL.pathname.startsWith("/webstore")) {
      return true;
    }
    if (parsedURL.protocol.startsWith("http") && parsedURL.hostname.match(/^chromewebstore\.google\.com\.?$/)) {
      return true;
    }
    return false;
  }
  disableExtensions() {
    this.extensionsEnabled = false;
    this.clearExtensionHeaders();
    this.clearExtensionUserAgentOverride();
  }
  enableExtensions() {
    this.extensionsEnabled = true;
  }
  /**
   * Clear extension-injected HTTP headers that should not persist after
   * navigation to a disallowed URL. Optionally pass the new inspected URL
   * to selectively clear only headers from extensions not allowed on that URL;
   * when omitted, all extension headers are cleared unconditionally.
   */
  clearExtensionHeaders(inspectedURL) {
    if (this.extraHeaders.size === 0) {
      return;
    }
    let cleared = false;
    if (inspectedURL) {
      for (const id of this.extraHeaders.keys()) {
        const extension = this.registeredExtensions.get(id);
        if (!extension || !extension.isAllowedOnTarget(inspectedURL)) {
          this.extraHeaders.delete(id);
          cleared = true;
        }
      }
    } else {
      this.extraHeaders.clear();
      cleared = true;
    }
    if (cleared) {
      this.syncExtraHeaders();
    }
  }
  /**
   * Reset the extension-set user agent override when the extension that
   * installed it is no longer allowed on the inspected URL (or
   * unconditionally, when no URL is given). The override lives in the
   * MultitargetNetworkManager singleton and would otherwise fan out to every
   * future target even after the owning extension's authority ended.
   */
  clearExtensionUserAgentOverride(inspectedURL) {
    if (!this.userAgentOverrideOwner) {
      return;
    }
    const extension = this.registeredExtensions.get(this.userAgentOverrideOwner);
    if (!this.extensionsEnabled || !inspectedURL || !extension || !extension.isAllowedOnTarget(inspectedURL)) {
      this.userAgentOverrideOwner = null;
      SDK3.NetworkManager.MultitargetNetworkManager.instance().setUserAgentOverride("", null);
    }
  }
  /**
   * Collect all extension-injected headers into a single object and push
   * them to the network layer.
   */
  syncExtraHeaders() {
    const allHeaders = /* @__PURE__ */ Object.create(null);
    for (const headers of this.extraHeaders.values()) {
      for (const [name, value] of headers) {
        if (typeof value === "string") {
          allHeaders[name] = value;
        }
      }
    }
    SDK3.NetworkManager.MultitargetNetworkManager.instance().setExtraHTTPHeaders(allHeaders);
  }
};
var Events = /* @__PURE__ */ ((Events2) => {
  Events2["SidebarPaneAdded"] = "SidebarPaneAdded";
  return Events2;
})(Events || {});
var ExtensionServerPanelView = class extends UI6.View.SimpleView {
  name;
  panel;
  constructor(name, title, panel) {
    const kebabTitle = Platform2.StringUtilities.toKebabCase(title);
    const viewId = Platform2.StringUtilities.isExtendedKebabCase(kebabTitle) ? kebabTitle : "extension-panel";
    super({ title, viewId });
    this.name = name;
    this.panel = panel;
  }
  viewId() {
    return this.name;
  }
  widget() {
    return Promise.resolve(this.panel);
  }
};
var ExtensionStatus = class {
  /* eslint-disable @typescript-eslint/naming-convention */
  OK;
  E_EXISTS;
  E_BADARG;
  E_BADARGTYPE;
  E_NOTFOUND;
  E_NOTSUPPORTED;
  E_PROTOCOLERROR;
  E_FAILED;
  /* eslint-enable @typescript-eslint/naming-convention */
  constructor() {
    function makeStatus(code, description, ...details) {
      const status = { code, description, details };
      if (code !== "OK") {
        status.isError = true;
        console.error("Extension server error: " + Platform2.StringUtilities.sprintf(description, ...details));
      }
      return status;
    }
    this.OK = makeStatus.bind(null, "OK", "OK");
    this.E_EXISTS = makeStatus.bind(null, "E_EXISTS", "Object already exists: %s");
    this.E_BADARG = makeStatus.bind(null, "E_BADARG", "Invalid argument %s: %s");
    this.E_BADARGTYPE = makeStatus.bind(null, "E_BADARGTYPE", "Invalid type for argument %s: got %s, expected %s");
    this.E_NOTFOUND = makeStatus.bind(null, "E_NOTFOUND", "Object not found: %s");
    this.E_NOTSUPPORTED = makeStatus.bind(null, "E_NOTSUPPORTED", "Object does not support requested operation: %s");
    this.E_PROTOCOLERROR = makeStatus.bind(null, "E_PROTOCOLERROR", "Inspector protocol error: %s");
    this.E_FAILED = makeStatus.bind(null, "E_FAILED", "Operation failed: %s");
  }
};

// ../../front_end/panels/common/PersistenceUtils.ts
var PersistenceUtils_exports = {};
__export(PersistenceUtils_exports, {
  LinkDecorator: () => LinkDecorator,
  PersistenceUtils: () => PersistenceUtils
});
import "../../ui/kit/kit.js";
import * as Common5 from "../../core/common/common.js";
import * as i18n11 from "../../core/i18n/i18n.js";
import * as Platform3 from "../../core/platform/platform.js";
import * as Persistence3 from "../../models/persistence/persistence.js";
import * as Workspace3 from "../../models/workspace/workspace.js";
import * as Components2 from "../../ui/legacy/components/utils/utils.js";
import { html as html7 } from "../../ui/lit/lit.js";
var UIStrings4 = {
  /**
   * @description Tooltip text indicating that a file is linked to a source map.
   * @example {example.url} PH1
   */
  linkedToSourceMapS: "Linked to source map: {PH1}",
  /**
   * @description Tooltip text indicating that a file is linked to another file.
   * @example {example.url} PH1
   */
  linkedToS: "Linked to {PH1}"
};
var str_4 = i18n11.i18n.registerUIStrings("panels/common/PersistenceUtils.ts", UIStrings4);
var i18nString4 = i18n11.i18n.getLocalizedString.bind(void 0, str_4);
var PersistenceUtils = class _PersistenceUtils {
  static tooltipForUISourceCode(uiSourceCode) {
    const binding = Persistence3.Persistence.PersistenceImpl.instance().binding(uiSourceCode);
    if (!binding) {
      return "";
    }
    if (uiSourceCode === binding.network) {
      return Persistence3.FileSystemWorkspaceBinding.FileSystemWorkspaceBinding.tooltipForUISourceCode(
        binding.fileSystem
      );
    }
    if (binding.network.contentType().isFromSourceMap()) {
      return i18nString4(
        UIStrings4.linkedToSourceMapS,
        { PH1: Platform3.StringUtilities.trimMiddle(binding.network.url(), 150) }
      );
    }
    return i18nString4(UIStrings4.linkedToS, { PH1: Platform3.StringUtilities.trimMiddle(binding.network.url(), 150) });
  }
  static iconForUISourceCode(uiSourceCode) {
    const binding = Persistence3.Persistence.PersistenceImpl.instance().binding(uiSourceCode);
    if (binding) {
      if (!Common5.ParsedURL.schemeIs(binding.fileSystem.url(), "file:")) {
        return null;
      }
      const dotClass = Persistence3.NetworkPersistenceManager.NetworkPersistenceManager.instance().project() === binding.fileSystem.project() ? "purple" : "green";
      return html7`<devtools-icon class="small dot ${dotClass}" name="document"
                                 title=${_PersistenceUtils.tooltipForUISourceCode(binding.network)}>
                  </devtools-icon>`;
    }
    if (uiSourceCode.project().type() !== Workspace3.Workspace.projectTypes.FileSystem || !Common5.ParsedURL.schemeIs(uiSourceCode.url(), "file:")) {
      return null;
    }
    if (Persistence3.NetworkPersistenceManager.NetworkPersistenceManager.instance().isActiveHeaderOverrides(
      uiSourceCode
    )) {
      return html7`<devtools-icon class="small dot purple" name="document"></devtools-icon>`;
    }
    return html7`<devtools-icon class="small" name="document"
                               title=${_PersistenceUtils.tooltipForUISourceCode(uiSourceCode)}>
                </devtools-icon>`;
  }
};
var LinkDecorator = class extends Common5.ObjectWrapper.ObjectWrapper {
  constructor(persistence) {
    super();
    persistence.addEventListener(Persistence3.Persistence.Events.BindingCreated, this.#bindingChanged, this);
    persistence.addEventListener(Persistence3.Persistence.Events.BindingRemoved, this.#bindingChanged, this);
  }
  #bindingChanged(event) {
    const binding = event.data;
    this.dispatchEventToListeners(Components2.Linkifier.LinkDecorator.Events.LINK_ICON_CHANGED, binding.network);
  }
  linkIcon(uiSourceCode) {
    return PersistenceUtils.iconForUISourceCode(uiSourceCode);
  }
};

// ../../front_end/panels/common/PreviewFactory.ts
var PreviewFactory_exports = {};
__export(PreviewFactory_exports, {
  PreviewFactory: () => PreviewFactory
});
import * as Common6 from "../../core/common/common.js";
import * as i18n13 from "../../core/i18n/i18n.js";
import * as TextUtils2 from "../../core/text_utils/text_utils.js";
import * as SourceFrame from "../../ui/legacy/components/source_frame/source_frame.js";
import * as UI7 from "../../ui/legacy/legacy.js";
var UIStrings5 = {
  /**
   * @description Text shown in the empty widget when data fails to load in the preview factory of the Sources panel.
   */
  failedToLoadData: "Failed to load data",
  /**
   * @description Text shown in the empty widget when there is no content to preview in the preview factory of the Sources panel.
   */
  nothingToPreview: "Nothing to preview"
};
var str_5 = i18n13.i18n.registerUIStrings("panels/common/PreviewFactory.ts", UIStrings5);
var i18nString5 = i18n13.i18n.getLocalizedString.bind(void 0, str_5);
var PreviewFactory = class {
  static async createPreview(provider, mimeType) {
    let resourceType = Common6.ResourceType.ResourceType.fromMimeType(mimeType);
    if (resourceType === Common6.ResourceType.resourceTypes.Other) {
      resourceType = provider.contentType();
    }
    switch (resourceType) {
      case Common6.ResourceType.resourceTypes.Image:
        return new SourceFrame.ImageView.ImageView(mimeType, provider);
      case Common6.ResourceType.resourceTypes.Font:
        return new SourceFrame.FontView.FontView(mimeType, provider);
    }
    const contentData = await provider.requestContentData();
    if (TextUtils2.ContentData.ContentData.isError(contentData)) {
      return new UI7.EmptyWidget.EmptyWidget(i18nString5(UIStrings5.failedToLoadData), contentData.error);
    }
    if (!contentData.isTextContent) {
      return null;
    }
    if (!contentData.text) {
      return new UI7.EmptyWidget.EmptyWidget(i18nString5(UIStrings5.nothingToPreview), "");
    }
    const parsedXML = SourceFrame.XMLView.XMLView.parseXML(contentData.text, contentData.mimeType);
    if (parsedXML) {
      return SourceFrame.XMLView.XMLView.createSearchableView(parsedXML);
    }
    const jsonView = await SourceFrame.JSONView.JSONView.createView(contentData.text);
    if (jsonView) {
      return jsonView;
    }
    const highlighterType = mimeType.replace(/;.*/, "") || provider.contentType().canonicalMimeType();
    return SourceFrame.ResourceSourceFrame.ResourceSourceFrame.createSearchableView(provider, highlighterType);
  }
};

// ../../front_end/panels/common/DOMLinkifier.ts
var DOMLinkifier_exports = {};
__export(DOMLinkifier_exports, {
  DOMNodeLink: () => DOMNodeLink,
  DeferredDOMNodeLink: () => DeferredDOMNodeLink,
  Linkifier: () => Linkifier3
});
import * as Common7 from "../../core/common/common.js";
import * as i18n15 from "../../core/i18n/i18n.js";
import * as SDK4 from "../../core/sdk/sdk.js";
import * as UI8 from "../../ui/legacy/legacy.js";
import { Directives as Directives5, html as html8, nothing as nothing4, render as render7 } from "../../ui/lit/lit.js";
import * as VisualLogging2 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/common/domLinkifier.css.js
var domLinkifier_css_default = `/*
 * Copyright 2018 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  :scope {
    display: inline;
  }

  .node-link {
    cursor: pointer;
    display: inline;
    pointer-events: auto;
    outline-offset: var(--sys-size-2);

    /* If the element has lots of classes, don't let the label get too wide */
    text-overflow: ellipsis;
    overflow: hidden;
    max-width: min(100%, var(--sys-size-35));

    &:focus-visible {
      outline-width: unset;
    }

    &.dynamic-link:hover {
      text-decoration: underline;
    }
  }

  .node-link.disabled {
    .node-label-name,
    .node-label-class,
    .node-label-pseudo,
    .node-label-name .dynamic-link,
    .node-label-id {
      color: var(--sys-color-state-disabled);
    }
  }

  .node-label-name {
    color: var(--sys-color-token-tag);

    .dynamic-link & {
      color: var(--text-link);
    }
  }

  .node-label-class,
  .node-label-pseudo {
    color: var(--sys-color-token-attribute);
  }
}

/*# sourceURL=${import.meta.resolve("./domLinkifier.css")} */`;

// ../../front_end/panels/common/DOMLinkifier.ts
var { classMap, ifDefined: ifDefined2 } = Directives5;
var { widget: widget3 } = UI8.Widget;
var UIStrings6 = {
  /**
   * @description Text displayed when trying to create a link to a node in the UI, but the node
   * location could not be found so we display this placeholder instead. Node refers to a DOM node.
   * This should be translated if appropriate.
   */
  node: "<node>"
};
var str_6 = i18n15.i18n.registerUIStrings("panels/common/DOMLinkifier.ts", UIStrings6);
var i18nString6 = i18n15.i18n.getLocalizedString.bind(void 0, str_6);
var DEFAULT_VIEW6 = (input, _output, target) => {
  render7(html8`${input.tagName || input.pseudo ? html8`
    <style>${domLinkifier_css_default}</style>
    <span class="monospace">
      <button class="node-link text-button link-style ${classMap({
    "dynamic-link": Boolean(input.dynamic),
    disabled: Boolean(input.disabled)
  })}"
          aria-description=${ifDefined2(input.ariaDescription)}
          jslog=${VisualLogging2.link("node").track({ click: true, keydown: "Enter" })}
          tabindex=${input.preventKeyboardFocus ? -1 : 0}
          @click=${input.onClick}
          @mouseover=${input.onMouseOver}
          @mouseleave=${input.onMouseLeave}
          title=${[
    input.tagName ?? "",
    input.id ? `#${input.id}` : "",
    ...input.classes.map((c) => `.${c}`),
    input.pseudo ? `::${input.pseudo}` : ""
  ].join(" ")}>${[
    input.tagName ? html8`<span class="node-label-name">${input.tagName}</span>` : nothing4,
    input.id ? html8`<span class="node-label-id">#${input.id}</span>` : nothing4,
    ...input.classes.map((className) => html8`<span class="extra node-label-class">.${className}</span>`),
    input.pseudo ? html8`<span class="extra node-label-pseudo">${input.pseudo}</span>` : nothing4
  ]}</button>
    </span>` : i18nString6(UIStrings6.node)}`, target);
};
var DOMNodeLink = class extends UI8.Widget.Widget {
  #node = void 0;
  #options = void 0;
  #view;
  constructor(element, node, options, view = DEFAULT_VIEW6) {
    super(element, { useShadowDom: true });
    this.element.classList.remove("vbox");
    this.#node = node;
    this.#options = options;
    this.#view = view;
    this.performUpdate();
  }
  set node(node) {
    this.#node = node;
    this.performUpdate();
  }
  set options(options) {
    this.#options = options;
    this.performUpdate();
  }
  performUpdate() {
    const options = this.#options ?? {
      tooltip: void 0,
      preventKeyboardFocus: void 0,
      textContent: void 0,
      isDynamicLink: false,
      disabled: false,
      ariaDescription: void 0
    };
    const viewInput = {
      dynamic: options.isDynamicLink,
      disabled: options.disabled,
      preventKeyboardFocus: options.preventKeyboardFocus,
      classes: [],
      onClick: () => {
        void Common7.Revealer.reveal(this.#node);
        void this.#node?.scrollIntoView();
        options.onClick?.();
        return false;
      },
      onMouseOver: () => {
        this.#node?.highlight?.();
      },
      onMouseLeave: () => {
        SDK4.OverlayModel.OverlayModel.hideDOMNodeHighlight(SDK4.TargetManager.TargetManager.instance());
      },
      ariaDescription: options.ariaDescription
    };
    if (!this.#node) {
      this.#view(viewInput, void 0, this.contentElement);
      return;
    }
    let node = this.#node;
    const isPseudo = node.nodeType() === Node.ELEMENT_NODE && node.pseudoType();
    if (isPseudo && node.parentNode) {
      node = node.parentNode;
    }
    if (node.isViewTransitionPseudoNode()) {
      viewInput.pseudo = `::${this.#node.pseudoType()}(${this.#node.pseudoIdentifier()})`;
      this.#view(viewInput, void 0, this.contentElement);
      return;
    }
    if (options.textContent) {
      viewInput.tagName = options.textContent;
      this.#view(viewInput, void 0, this.contentElement);
      return;
    }
    viewInput.tagName = node.nodeNameInCorrectCase();
    const idAttribute = node.getAttribute("id");
    if (idAttribute) {
      viewInput.id = idAttribute;
    }
    const classAttribute = node.getAttribute("class");
    if (classAttribute) {
      const classes = classAttribute.split(/\s+/);
      if (classes.length) {
        const foundClasses = /* @__PURE__ */ new Set();
        for (let i = 0; i < classes.length; ++i) {
          const className = classes[i];
          if (className && !options.hiddenClassList?.includes(className) && !foundClasses.has(className)) {
            foundClasses.add(className);
          }
        }
        viewInput.classes = [...foundClasses];
      }
    }
    if (isPseudo) {
      const pseudoIdentifier = this.#node.pseudoIdentifier();
      let pseudoText = "::" + this.#node.pseudoType();
      if (pseudoIdentifier) {
        pseudoText += `(${pseudoIdentifier})`;
      }
      viewInput.pseudo = pseudoText;
    }
    this.#view(viewInput, void 0, this.contentElement);
  }
};
var DEFERRED_DEFAULT_VIEW = (input, _output, target) => {
  render7(html8`
      <style>${domLinkifier_css_default}</style>
      <button class="node-link text-button link-style"
          jslog=${VisualLogging2.link("node").track({ click: true })}
          tabindex=${input.preventKeyboardFocus ? -1 : 0}
          @click=${input.onClick}
          @mousedown=${(e) => e.consume()}>
        <slot>${input.textContent ?? nothing4}</slot>
      </button>`, target);
};
var DeferredDOMNodeLink = class extends UI8.Widget.Widget {
  #deferredNode = void 0;
  #options = void 0;
  #styleSheetId = void 0;
  #view;
  constructor(element, deferredNode, options, styleSheetId, view = DEFERRED_DEFAULT_VIEW) {
    super(element, { useShadowDom: true });
    this.element.classList.remove("vbox");
    this.#deferredNode = deferredNode;
    this.#styleSheetId = styleSheetId;
    this.#options = options;
    this.#view = view;
    this.performUpdate();
  }
  set deferredNode(deferredNode) {
    if (this.#deferredNode === deferredNode) {
      return;
    }
    this.#deferredNode = deferredNode;
    this.requestUpdate();
  }
  set options(options) {
    if (this.#options === options) {
      return;
    }
    this.#options = options;
    this.requestUpdate();
  }
  set styleSheetId(styleSheetId) {
    if (this.#styleSheetId === styleSheetId) {
      return;
    }
    this.#styleSheetId = styleSheetId;
    this.requestUpdate();
  }
  performUpdate() {
    const viewInput = {
      preventKeyboardFocus: this.#options?.preventKeyboardFocus,
      textContent: this.#options?.textContent,
      onClick: () => {
        this.#deferredNode?.resolve?.((node) => {
          if (node && this.#styleSheetId) {
            for (const adoptedStyle of node.adoptedStyleSheetsForNode) {
              if (adoptedStyle.id === this.#styleSheetId) {
                void Common7.Revealer.reveal(adoptedStyle);
                return;
              }
            }
          }
          void Common7.Revealer.reveal(node);
          void node?.scrollIntoView();
          this.#options?.onClick?.();
        });
      }
    };
    this.#view(viewInput, void 0, this.contentElement);
  }
};
var linkifierInstance;
var Linkifier3 = class _Linkifier {
  static instance(opts = { forceNew: null }) {
    const { forceNew } = opts;
    if (!linkifierInstance || forceNew) {
      linkifierInstance = new _Linkifier();
    }
    return linkifierInstance;
  }
  linkify(node, options) {
    if (node instanceof SDK4.DOMModel.DOMNode) {
      return html8`<devtools-widget ${widget3((e) => new DOMNodeLink(e, node, options))}>${options?.textContent ? html8`${options.textContent}` : nothing4}</devtools-widget>`;
    }
    if (node instanceof SDK4.DOMModel.DeferredDOMNode) {
      return html8`<devtools-widget ${widget3((e) => new DeferredDOMNodeLink(e, node, options))}>${options?.textContent ? html8`${options.textContent}` : nothing4}</devtools-widget>`;
    }
    throw new Error("Can't linkify non-node");
  }
};

// ../../front_end/panels/common/CommentThreadWidget.ts
var CommentThreadWidget_exports = {};
__export(CommentThreadWidget_exports, {
  CommentThreadWidget: () => CommentThreadWidget,
  DEFAULT_VIEW: () => DEFAULT_VIEW7,
  computeCommentTitle: () => computeCommentTitle,
  inputDisclaimer: () => inputDisclaimer
});
import "../../ui/components/spinners/spinners.js";
import "../../ui/components/tooltips/tooltips.js";
import * as Host5 from "../../core/host/host.js";
import * as i18n17 from "../../core/i18n/i18n.js";
import * as SDK5 from "../../core/sdk/sdk.js";
import * as Buttons4 from "../../ui/components/buttons/buttons.js";
import * as Input from "../../ui/components/input/input.js";
import * as MarkdownView from "../../ui/components/markdown_view/markdown_view.js";
import * as UI9 from "../../ui/legacy/legacy.js";
import * as Lit2 from "../../ui/lit/lit.js";
import * as VisualLogging3 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/common/commentThreadWidget.css.js
var commentThreadWidget_css_default = `/*
 * Copyright 2026 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .comment-thread-widget {
    display: flex;
    width: var(--sys-size-30);
    padding: var(--sys-size-8);
    flex-direction: column;
    align-items: flex-start;
    gap: var(--sys-size-4);
    border-radius: var(--sys-shape-corner-medium);
    background: var(--sys-color-base);
    box-shadow: var(--sys-elevation-level2);
    cursor: default;
  }

  .comment-thread-widget.submitted {
    background: var(--sys-color-surface2);
  }

  .header {
    display: flex;
    width: 100%;
    justify-content: space-between;
    align-items: center;
    gap: var(--sys-size-4);
  }

  .header-actions {
    display: flex;
    align-items: center;
    gap: var(--sys-size-3);
    flex-shrink: 0;
  }

  .sent-status,
  .working-status {
    display: flex;
    align-items: center;
    gap: var(--sys-size-2);
    font-size: var(--sys-typescale-body5-size);
    color: var(--sys-color-on-surface-subtle);
    flex-shrink: 0;
  }

  .check-icon {
    width: var(--sys-size-7);
    height: var(--sys-size-7);
    color: var(--sys-color-on-surface-subtle);
  }

  .selected-item {
    display: flex;
    height: calc(var(--sys-size-8) + var(--sys-size-2));
    padding: var(--sys-size-2) var(--sys-size-4) var(--sys-size-2) var(--sys-size-3);
    align-items: center;
    border-radius: var(--sys-shape-corner-extra-small);
    border: var(--sys-size-1) solid var(--sys-color-divider);
    background: var(--sys-color-base);
    font-family: var(--source-code-font-family);
    font-size: var(--monospace-font-size);
    color: var(--sys-color-token-tag);
    overflow: hidden;
    max-width: 100%;
    min-width: 0;
  }

  .thread-body {
    display: flex;
    flex-direction: column;
    gap: var(--sys-size-4);
    /* Extra room so the focus ring of the editable comment is not clipped by
       the scroll container; the negative margin keeps the content in place. */
    box-sizing: border-box;
    width: calc(100% + 2 * var(--sys-size-2));
    margin: calc(-1 * var(--sys-size-2));
    padding: var(--sys-size-2);
    max-height: calc(min(var(--sys-size-32), 50vh) + 2 * var(--sys-size-2));
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    scrollbar-color: transparent transparent;
  }

  .thread-body:hover,
  .thread-body:focus-within {
    scrollbar-color: var(--sys-color-neutral-outline) transparent;
  }

  .comment-text {
    width: 100%;
    font-family: var(--default-font-family);
    font-size: var(--sys-typescale-body4-size);
    color: var(--sys-color-on-surface-subtle);
    line-height: var(--sys-size-9);
    overflow-wrap: break-word;
    white-space: pre-wrap;
  }

  button.comment-text {
    display: block;
    margin: 0;
    padding: 0;
    border: none;
    border-radius: var(--sys-shape-corner-extra-small);
    background: none;
    text-align: start;
    cursor: pointer;
    /* Keep the focus ring visible when focusing scrolls the comment into view. */
    scroll-margin: var(--sys-size-2);

    &:hover {
      background-color: var(--sys-color-state-hover-on-subtle);
    }

    &:focus-visible {
      outline: var(--sys-size-2) solid var(--sys-color-state-focus-ring);
    }
  }

  .agent-response {
    display: flex;
    gap: var(--sys-size-2);
    margin-top: var(--sys-size-4);
    width: 100%;
    align-items: flex-start;
  }

  .elbow {
    width: var(--sys-size-6);
    height: var(--sys-size-6);
    margin-left: var(--sys-size-3);
    margin-right: var(--sys-size-3);
    border-left: var(--sys-size-1) solid var(--sys-color-neutral-outline);
    border-bottom: var(--sys-size-1) solid var(--sys-color-neutral-outline);
    border-bottom-left-radius: var(--sys-size-6);
    flex-shrink: 0;
  }

  .response-content {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-width: 0;

    --code-block-background-color: var(--sys-color-base);
    --code-background-color: var(--sys-color-base);
  }

  .response-header {
    font-weight: bold;
    margin-bottom: var(--sys-size-2);
    font-family: var(--default-font-family);
    font-size: var(--sys-typescale-body5-size);
    line-height: var(--sys-size-8);
    color: var(--sys-color-on-surface-subtle);
  }

  .response-content devtools-markdown-view {
    font-family: var(--default-font-family);
    font-size: var(--sys-typescale-body4-size);
    color: var(--sys-color-on-surface-subtle);
    line-height: var(--sys-size-9);
  }

  .input {
    height: auto;
    min-height: var(--sys-size-14);
    max-height: var(--sys-size-27);
    field-sizing: content;
    resize: none;
    scrollbar-width: none;
    padding: var(--sys-size-5) var(--sys-size-8);
    border-radius: var(--sys-shape-corner-small);
    border: var(--sys-size-1) solid var(--sys-color-outline);
    background: var(--sys-color-base);
    font-family: var(--default-font-family);
    font-size: var(--sys-typescale-body5-size);
    line-height: var(--sys-size-9);
    letter-spacing: 0;
  }

  .input::placeholder {
    color: var(--sys-color-on-surface-subtle);
  }

  .footer {
    display: flex;
    width: 100%;
    justify-content: flex-end;
    align-items: center;
    gap: var(--sys-size-5);
  }

  .info-icon {
    color: var(--sys-color-on-surface-subtle);
    cursor: pointer;
  }

  .info-tooltip-container {
    max-width: var(--sys-size-28);
    padding: var(--sys-size-4) var(--sys-size-5);
  }

  .tooltip-link {
    display: block;
    margin-top: var(--sys-size-4);
    color: var(--sys-color-primary);
    padding-left: 0;
    background: none;
    border: none;
    font: inherit;
    text-decoration: underline;
    cursor: pointer;
  }

  .element-removed-banner {
    display: flex;
    align-self: stretch;
    align-items: center;
    gap: var(--sys-size-3);
    /* Bleed past the widget padding so the banner spans the full width and sits flush with the bottom edge. */
    margin: var(--sys-size-4) calc(-1 * var(--sys-size-8)) calc(-1 * var(--sys-size-8));
    padding: var(--sys-size-5) var(--sys-size-8);
    border-radius: 0 0 var(--sys-shape-corner-medium) var(--sys-shape-corner-medium);
    background: var(--sys-color-tonal-container);
    font-family: var(--default-font-family);
    font-size: var(--sys-typescale-body5-size);
    line-height: var(--sys-size-8);
    color: var(--sys-color-on-tonal-container);
  }

  .element-removed-icon {
    width: var(--sys-size-7);
    height: var(--sys-size-7);
    flex-shrink: 0;
    color: var(--sys-color-on-tonal-container);
  }

  .selected-item devtools-widget,
  .selected-item-text {
    display: block;
    flex: 0 1 auto;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
}

/*# sourceURL=${import.meta.resolve("./commentThreadWidget.css")} */`;

// ../../front_end/panels/common/CommentThreadWidget.ts
var { html: html9, render: render8, Directives: { classMap: classMap2, createRef, ref: ref2 } } = Lit2;
var { widget: widget4 } = UI9.Widget;
var UIStrings7 = {
  /**
   * @description Text next to the checkmark in the comment thread header indicating that comments have been sent to
   * the agent.
   */
  sent: "Sent",
  /**
   * @description Tooltip and accessible label for the icon button in the comment thread header that deletes a queued
   * comment (a comment saved locally but not yet sent to the agent).
   */
  deleteQueuedComment: "Delete queued comment",
  /**
   * @description Tooltip on the text of a queued comment (a comment saved locally but not yet sent to the agent).
   * Clicking the text, or pressing Enter or Space while it has focus, opens it for editing.
   */
  editQueuedComment: "Edit queued comment",
  /**
   * @description Alt text for the checkmark icon in the comment thread header indicating that comments have been sent
   * to the agent.
   */
  sentCheckmark: "Sent checkmark",
  /**
   * @description Text next to a spinner in the comment thread header indicating that the agent has picked up the
   * comments and is working on them.
   */
  working: "Working",
  /**
   * @description Label for the agent response section in the comment thread.
   */
  response: "Response:",
  /**
   * @description Label for the aria-label of the save edited comment button.
   */
  save: "Save",
  /**
   * @description Label for the aria-label of the add comment button.
   */
  sendToAgent: "Send to agent",
  /**
   * @description Label of the submit button while the Cmd (Mac) or Ctrl (Windows/Linux) key is held. Clicking it
   * saves the comment locally so that it is sent to the agent together with the next comment, instead of immediately.
   */
  queueComment: "Queue comment",
  /**
   * @description aria-label for the comment text area.
   */
  commentInputAriaLabel: "Comment input",
  /**
   * @description Placeholder text for the comment text area, explaining the keyboard shortcut that queues a comment
   * (saves it locally so it is sent to the agent together with the next comment).
   * @example {Ctrl} PH1
   */
  queueCommentsPlaceholder: "{PH1} + \u21B5 to queue comments",
  /**
   * @description Accessible description for the Send to agent button, informing screen reader users of the keyboard
   * shortcut to queue the comment instead of sending it immediately.
   * @example {Ctrl} PH1
   */
  queueCommentAriaDescription: "Press {PH1}+Enter to queue the comment",
  /**
   * @description Banner text shown at the bottom of a comment thread when the element the comment was
   * attached to has been removed and can no longer be found.
   */
  elementNoLongerAvailable: "The element is no longer available"
};
var UIStringsNotTranslate2 = {
  /**
   * @description Disclaimer text in the info tooltips of the comment thread and the comments pane.
   */
  inputDisclaimer: "Comments and content attached to comments, and DOM/CSS changes recorded in the comment mode are sent to the connected third-party agent to assist with debugging and code updates"
};
var str_7 = i18n17.i18n.registerUIStrings("panels/common/CommentThreadWidget.ts", UIStrings7);
var i18nString7 = i18n17.i18n.getLocalizedString.bind(void 0, str_7);
var lockedString3 = i18n17.i18n.lockedString;
function inputDisclaimer() {
  return lockedString3(UIStringsNotTranslate2.inputDisclaimer);
}
var DEFAULT_VIEW7 = (input, _output, target) => {
  const hasComment = input.comments.length > 0;
  const showCommentInput = !hasComment || input.isEditing;
  let buttonText;
  if (input.isEditing) {
    buttonText = i18nString7(UIStrings7.save);
  } else {
    buttonText = input.isQueueModifierPressed ? i18nString7(UIStrings7.queueComment) : i18nString7(UIStrings7.sendToAgent);
  }
  const submit = (queue) => {
    if (input.isEditing) {
      input.onSaveEdit(input.commentText);
      return;
    }
    if (queue) {
      input.onQueueComment(input.commentText);
    } else {
      input.onAddComment(input.commentText);
    }
  };
  const renderHeaderStatus = () => {
    if (!hasComment) {
      return Lit2.nothing;
    }
    switch (input.status) {
      case "SENT_TO_AGENT":
        if (input.transmitted) {
          return html9`
            <div class="working-status">
              <devtools-spinner></devtools-spinner>
              <span>${i18nString7(UIStrings7.working)}</span>
            </div>
          `;
        }
        return html9`
          <div class="sent-status">
            <devtools-icon
              class="check-icon"
              name="checkmark"
              aria-label=${i18nString7(UIStrings7.sentCheckmark)}>
            </devtools-icon>
            <span>${i18nString7(UIStrings7.sent)}</span>
          </div>
        `;
      // clang-format on
      case "ACTIVE":
        return html9`
          <devtools-button
            class="delete-button"
            aria-label=${i18nString7(UIStrings7.deleteQueuedComment)}
            .iconName=${"bin"}
            .variant=${Buttons4.Button.Variant.ICON}
            .size=${Buttons4.Button.Size.SMALL}
            .title=${i18nString7(UIStrings7.deleteQueuedComment)}
            @click=${input.onDeleteQueuedComment}
          ></devtools-button>
        `;
      // clang-format on
      default:
        return Lit2.nothing;
    }
  };
  render8(html9`
    <style>@scope to (devtools-widget > *) { ${Input.textInputStyles} }</style>
    <style>${commentThreadWidget_css_default}</style>
    <div
      class="comment-thread-widget ${classMap2({ submitted: !showCommentInput })}"
      jslog=${VisualLogging3.popover("comment-thread")}>
      <div class="header">
        <span class="selected-item">
          ${"node" in input.title ? widget4(DOMNodeLink, { node: input.title.node }) : html9`<span class="selected-item-text">${input.title.text}</span>`}
        </span>
        <div class="header-actions">
          ${renderHeaderStatus()}
        </div>
      </div>

      ${showCommentInput ? html9`
        <textarea
          ${ref2(input.textAreaRef)}
          autofocus
          class="devtools-text-input input"
          rows="1"
          aria-label=${i18nString7(UIStrings7.commentInputAriaLabel)}
          .value=${input.commentText}
          @input=${input.onCommentTextChange}
          @keydown=${(event) => {
    const queueModifier = UI9.KeyboardShortcut.KeyboardShortcut.eventHasCtrlEquivalentKey(event);
    input.onQueueModifierChange(queueModifier);
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      submit(queueModifier);
    }
  }}
          @keyup=${(event) => input.onQueueModifierChange(UI9.KeyboardShortcut.KeyboardShortcut.eventHasCtrlEquivalentKey(event))}
          @blur=${() => input.onQueueModifierChange(false)}
          jslog=${VisualLogging3.textField("comments-input").track({ keydown: "Enter" })}
          placeholder=${input.placeholder}
        ></textarea>
        <div class="footer">
          <devtools-icon
            class="info-icon"
            name="info"
            aria-label="Info"
            aria-details="comment-thread-info-tooltip"
            tabindex="0"
          ></devtools-icon>
          <devtools-tooltip
            id="comment-thread-info-tooltip"
            variant="rich"
          >
            <div class="info-tooltip-container">
              ${inputDisclaimer()}
            </div>
          </devtools-tooltip>
          <devtools-button
            aria-label=${buttonText}
            .accessibleDescription=${input.isEditing ? void 0 : input.queueCommentDescription}
            .disabled=${!input.commentText.trim()}
            @mousedown=${(event) => {
    event.preventDefault();
  }}
            @click=${(event) => submit(
    input.isQueueModifierPressed || UI9.KeyboardShortcut.KeyboardShortcut.eventHasCtrlEquivalentKey(event)
  )}
            jslog=${VisualLogging3.action("comments-send-to-agent").track({ click: true })}>
            ${buttonText}
          </devtools-button>
        </div>
      ` : html9`<div class="thread-body">${input.comments.map((comment) => comment.author === "DEVELOPER" ? input.status === "ACTIVE" ? html9`
            <button class="comment-text"
              autofocus
              title=${i18nString7(UIStrings7.editQueuedComment)}
              @click=${() => input.onSetEditMode(true)}
              jslog=${VisualLogging3.action("comments-edit-queued-comment").track({ click: true })}
            >${comment.text}</button>
          ` : html9`
            <div class="comment-text">${comment.text}</div>
          ` : html9`
          <div class="agent-response">
            <div class="elbow"></div>
            <div class="response-content">
              <div class="response-header">${i18nString7(UIStrings7.response)}</div>
              ${MarkdownView.MarkdownView.renderTextAsMarkdown(
    comment.text,
    new MarkdownView.MarkdownView.MarkdownInsightRenderer(),
    { normalizeClosingFences: true }
  )}
            </div>
          </div>
        `)}</div>
      `}

      ${input.elementRemoved ? html9`
        <div class="element-removed-banner" role="status">
          <span>${i18nString7(UIStrings7.elementNoLongerAvailable)}</span>
        </div>
      ` : Lit2.nothing}
    </div>
  `, target);
};
var CommentThreadWidget = class extends UI9.Widget.Widget {
  title = { text: "" };
  #comments = [];
  #commentText = "";
  #status = "DRAFT";
  #transmitted = false;
  #isQueueModifierPressed = false;
  #elementRemoved = false;
  #textAreaRef = createRef();
  #view;
  #isEditing = false;
  onAddComment;
  onQueueComment;
  onDeleteQueuedComment;
  onSaveEdit;
  onStartEdit;
  constructor(element, view = DEFAULT_VIEW7) {
    super(element);
    this.#view = view;
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
    void this.updateComplete.then(() => {
      this.#textAreaRef.value?.focus({ preventScroll: true });
    });
  }
  willHide() {
    this.#isQueueModifierPressed = false;
    super.willHide();
  }
  set comments(comments) {
    this.#comments = comments;
    this.requestUpdate();
  }
  set status(commentStatus) {
    this.#status = commentStatus;
    this.requestUpdate();
  }
  set transmitted(transmitted) {
    if (this.#transmitted === transmitted) {
      return;
    }
    this.#transmitted = transmitted;
    this.requestUpdate();
  }
  /**
   * When true, shows a banner indicating that the element the thread is anchored to has been removed.
   */
  set elementRemoved(elementRemoved) {
    if (this.#elementRemoved === elementRemoved) {
      return;
    }
    this.#elementRemoved = elementRemoved;
    this.requestUpdate();
  }
  get elementRemoved() {
    return this.#elementRemoved;
  }
  #onSetEditMode = (value) => {
    const commentText = this.#comments.find((c) => c.author === "DEVELOPER")?.text;
    if (this.#status !== "ACTIVE" || !commentText) {
      return;
    }
    this.onStartEdit?.();
    this.#commentText = commentText;
    this.#isEditing = value;
    this.requestUpdate();
    if (value) {
      void this.updateComplete.then(() => this.focus());
    }
  };
  #handleQueueModifierChange = (pressed) => {
    if (this.#isQueueModifierPressed !== pressed) {
      this.#isQueueModifierPressed = pressed;
      this.requestUpdate();
    }
  };
  #submit(text, callback) {
    const commentText = text.trim();
    if (commentText && callback) {
      callback(commentText);
      this.#commentText = "";
      this.requestUpdate();
    }
  }
  #handleAddComment = (text) => {
    this.#submit(text, this.onAddComment);
  };
  #handleQueueComment = (text) => {
    this.#submit(text, this.onQueueComment);
  };
  #handleDeleteQueuedComment = () => {
    this.onDeleteQueuedComment?.();
  };
  #handleOnSaveEdit = (text) => {
    this.#isEditing = false;
    this.#submit(text, this.onSaveEdit);
    this.requestUpdate();
    void this.updateComplete.then(() => this.focus());
  };
  #handleCommentTextChange = (event) => {
    const input = event.target;
    this.#commentText = input.value;
    this.requestUpdate();
  };
  performUpdate() {
    const viewInput = {
      title: this.title,
      comments: this.#comments,
      commentText: this.#commentText,
      placeholder: i18nString7(UIStrings7.queueCommentsPlaceholder, { PH1: Host5.Platform.isMac() ? "\u2318" : "Ctrl" }),
      queueCommentDescription: i18nString7(UIStrings7.queueCommentAriaDescription, { PH1: Host5.Platform.isMac() ? "Command" : "Ctrl" }),
      isQueueModifierPressed: this.#isQueueModifierPressed,
      elementRemoved: this.#elementRemoved,
      textAreaRef: this.#textAreaRef,
      status: this.#status,
      transmitted: this.#transmitted,
      onAddComment: this.#handleAddComment,
      onQueueComment: this.#handleQueueComment,
      onCommentTextChange: this.#handleCommentTextChange,
      onDeleteQueuedComment: this.#handleDeleteQueuedComment,
      onQueueModifierChange: this.#handleQueueModifierChange,
      onSaveEdit: this.#handleOnSaveEdit,
      onSetEditMode: this.#onSetEditMode,
      isEditing: this.#isEditing
    };
    this.#view(viewInput, void 0, this.contentElement);
  }
};
async function computeCommentTitle(anchor) {
  if (anchor.node) {
    const target = SDK5.TargetManager.TargetManager.instance().targetById(anchor.node.targetId);
    if (target) {
      const deferredNode = new SDK5.DOMModel.DeferredDOMNode(
        target,
        anchor.node.backendNodeId
      );
      const node = await deferredNode.resolvePromise();
      if (node) {
        return { node };
      }
    }
  }
  if (anchor.networkRequestId) {
    const target = SDK5.TargetManager.TargetManager.instance().primaryPageTarget();
    const request = target?.model(SDK5.NetworkManager.NetworkManager)?.requestForId(anchor.networkRequestId);
    if (request) {
      return { text: request.name() };
    }
  }
  return { text: anchor.textSignature || "" };
}

// ../../front_end/panels/common/CommentsOverlayWidget.ts
var CommentsOverlayWidget_exports = {};
__export(CommentsOverlayWidget_exports, {
  ActionDelegate: () => ActionDelegate,
  ButtonProvider: () => ButtonProvider,
  CommentsOverlayWidget: () => CommentsOverlayWidget,
  ContextMenuProvider: () => ContextMenuProvider,
  ThreadRevealer: () => ThreadRevealer
});
import * as i18n19 from "../../core/i18n/i18n.js";
import * as Root2 from "../../core/root/root.js";
import * as CommentManager from "../../models/comment_manager/comment_manager.js";
import * as Comments from "../../ui/comments/comments.js";
import * as UI10 from "../../ui/legacy/legacy.js";
import * as Lit3 from "../../ui/lit/lit.js";

// gen/front_end/panels/common/commentsOverlay.css.js
var commentsOverlay_css_default = `/*
 * Copyright 2026 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  :scope,
  .comments-overlay-container {
    position: fixed;
    inset: 0;
    pointer-events: none;
    /* Needs to be above regular panel widgets (e.g. flame chart at z-index 2000)
       but below floating glass panes (which start at z-index 3000). */
    z-index: 2500;
    overflow: hidden;
    width: 100vw;
    height: 100vh;
  }

  .comment-pin {
    position: absolute;
    top: 0;
    left: 0;
    pointer-events: auto;
    cursor: pointer;
    user-select: none;
    will-change: transform;
  }

  .comment-pin:hover .comment-cursor {
    transform: scale(1.15);
  }

  .comment-cursor {
    width: var(--sys-size-9);
    height: var(--sys-size-9);
    box-sizing: border-box;
    padding: 0;
    flex-shrink: 0;
    box-shadow: var(--sys-elevation-level2);
    border-radius:
      var(--sys-shape-corner-full) var(--sys-shape-corner-full)
      var(--sys-shape-corner-full) var(--sys-shape-corner-extra-small);
    border: var(--sys-size-2) solid var(--sys-color-primary);
    background: var(--sys-color-cdt-base-container);
    transition: transform 0.1s ease;
    transform-origin: center center;
  }

  .comment-cursor.resolved {
    border: none;
    background: var(--sys-color-primary);
  }

  .comment-anchor-highlight {
    position: absolute;
    top: 0;
    left: 0;
    pointer-events: none;
    border: var(--sys-size-2) solid var(--sys-color-primary);
    background-color: color-mix(in srgb, var(--sys-color-primary), transparent 90%);
    box-sizing: border-box;
    will-change: transform;
  }

  .comment-anchor-highlight.resolved {
    border-style: dashed;
  }

  .comment-hover-highlight {
    position: absolute;
    top: 0;
    left: 0;
    pointer-events: none;
    border: var(--sys-size-2) solid var(--sys-color-primary);
    background-color: color-mix(in srgb, var(--sys-color-primary), transparent 85%);
    box-sizing: border-box;
    will-change: transform;
  }

  .comment-popup-widget {
    position: absolute;
    top: 0;
    left: 0;
    z-index: 2501;
    pointer-events: auto;
    will-change: transform;
  }
}

/*# sourceURL=${import.meta.resolve("./commentsOverlay.css")} */`;

// ../../front_end/panels/common/CommentsOverlayWidget.ts
var UIStrings8 = {
  /**
   * @description Context menu item that creates a comment anchored to the right-clicked part of the DevTools UI.
   */
  addComment: "Add comment"
};
var str_8 = i18n19.i18n.registerUIStrings("panels/common/CommentsOverlayWidget.ts", UIStrings8);
var i18nString8 = i18n19.i18n.getLocalizedString.bind(void 0, str_8);
var {
  html: html10,
  render: render9,
  nothing: nothing6,
  Directives: { classMap: classMap3, repeat: repeat3, styleMap: styleMap2 }
} = Lit3;
var POPUP_MARGIN = 8;
var PIN_HEIGHT = 30;
var POPUP_WIDTH = 288;
var POPUP_HEIGHT = 220;
var AUTO_CLOSE_DELAY_MS = 2e3;
var HOVER_HIDE_DELAY_MS = 150;
var COMMENTS_VIEW_ID = "comments";
function getPopupItems(input) {
  const items = [];
  const activePosition = input.activePin ?? input.fallbackPosition;
  if (input.activeThread && activePosition) {
    items.push({
      thread: input.activeThread,
      position: activePosition,
      anchoredToPin: Boolean(input.activePin),
      title: input.title,
      actions: input,
      isHoverPreview: false
    });
  }
  if (input.hoveredThread && input.hoveredPin) {
    items.push({
      thread: input.hoveredThread,
      position: input.hoveredPin,
      anchoredToPin: true,
      title: input.hoveredTitle,
      actions: input.hoveredActions,
      isHoverPreview: true
    });
  }
  return items;
}
function renderAnchorHighlight(thread, highlight) {
  if (!thread || !highlight?.visible) {
    return nothing6;
  }
  return html10`
    <div
      class=${classMap3({
    "comment-anchor-highlight": true,
    resolved: thread.status === "RESOLVED"
  })}
      style=${styleMap2({
    transform: `translate3d(${highlight.left}px, ${highlight.top}px, 0)`,
    width: `${highlight.width}px`,
    height: `${highlight.height}px`
  })}>
    </div>
  `;
}
var DEFAULT_VIEW8 = (input, _output, target) => {
  render9(html10`
    <style>${commentsOverlay_css_default}</style>
    <div class="comments-overlay-container">
      ${input.hoverHighlight && input.hoverHighlight.visible ? html10`
        <div
          class="comment-hover-highlight"
          style=${styleMap2({
    transform: `translate3d(${input.hoverHighlight.left}px, ${input.hoverHighlight.top}px, 0)`,
    width: `${input.hoverHighlight.width}px`,
    height: `${input.hoverHighlight.height}px`
  })}>
        </div>
      ` : nothing6}
      ${renderAnchorHighlight(input.activeThread, input.activeHighlight)}
      ${renderAnchorHighlight(input.hoveredThread, input.hoveredHighlight)}
      ${repeat3(
    input.pins.filter((p) => p.visible),
    (p) => p.id,
    (p) => html10`
          <div
            class="comment-pin"
            aria-hidden="true"
            style=${styleMap2({
      transform: `translate3d(${p.left}px, ${p.top}px, 0)`
    })}
            @click=${() => input.onPinClick(p.id)}
            @mouseenter=${() => input.onPinMouseEnter(p.id)}
            @mouseleave=${input.onPinMouseLeave}>
            <div
              class=${classMap3({
      "comment-cursor": true,
      resolved: p.resolved
    })}>
            </div>
          </div>
        `
  )}
      ${repeat3(
    getPopupItems(input),
    // Keyed by thread so that the popup DOM (and focus) is kept when a
    // hover preview becomes the open thread.
    (item3) => item3.thread.id,
    (item3) => {
      const popupLeft = Math.min(
        Math.max(POPUP_MARGIN, item3.position.left),
        Math.max(POPUP_MARGIN, target.clientWidth - POPUP_WIDTH - POPUP_MARGIN)
      );
      const topOffset = item3.anchoredToPin ? item3.position.top + PIN_HEIGHT : item3.position.top - POPUP_MARGIN;
      const maxTop = target.clientHeight - (item3.anchoredToPin ? POPUP_HEIGHT : POPUP_MARGIN);
      const popupTop = Math.min(Math.max(POPUP_MARGIN, topOffset), Math.max(POPUP_MARGIN, maxTop));
      return html10`
            <div
              class="comment-popup-widget"
              style=${styleMap2({
        transform: `translate3d(${popupLeft}px, ${popupTop}px, 0)${item3.anchoredToPin ? "" : " translateY(-100%)"}`
      })}
              @mouseenter=${item3.isHoverPreview ? input.onPopupMouseEnter : nothing6}
              @mouseleave=${item3.isHoverPreview ? input.onPopupMouseLeave : nothing6}
              @mousedown=${item3.isHoverPreview ? input.onPopupInteract : nothing6}
              @focusin=${item3.isHoverPreview ? input.onPopupInteract : nothing6}>
              ${UI10.Widget.widget(CommentThreadWidget, {
        title: item3.title,
        comments: [...item3.thread.comments],
        status: item3.thread.status,
        transmitted: item3.thread.transmitted,
        onAddComment: item3.actions.onAddComment,
        onDeleteQueuedComment: item3.actions.onDeleteQueuedComment,
        onQueueComment: item3.actions.onQueueComment,
        onSaveEdit: item3.actions.onSaveEdit,
        onStartEdit: item3.actions.onStartEdit,
        elementRemoved: item3.thread.isOrphaned
      })}
            </div>
          `;
    }
  )}
    </div>
  `, target);
};
function isEventInsidePopupOrPin(event) {
  const composedTarget = event.composedPath()[0];
  const target = composedTarget instanceof Element ? composedTarget : event.target;
  return target instanceof Element && Boolean(Comments.CommentAnchorResolver.closestAcrossShadow(target, ".comment-popup-widget, .comment-pin"));
}
var CommentsOverlayWidget = class extends UI10.Widget.Widget {
  static INJECT = [CommentManager.CommentManager.CommentManager];
  #view;
  #commentManager;
  #commentOverlayManager;
  #activeThreadId = null;
  /**
   * Thread previewed because its pin (or its preview popup) is hovered. Shown
   * next to the open thread; never equal to `#activeThreadId`.
   */
  #hoveredThreadId = null;
  #hoverHideTimeoutId = null;
  #fallbackPosition = null;
  #closeTimeoutId = null;
  #titleCache = /* @__PURE__ */ new WeakMap();
  #getThread(threadId) {
    return threadId ? this.#commentManager.getCommentThread(threadId) ?? null : null;
  }
  #setActiveThreadId(threadId) {
    this.#fallbackPosition = null;
    if (this.#activeThreadId !== threadId) {
      this.#clearCloseTimeout();
      this.#clearHover();
      this.#activeThreadId = threadId;
      this.#updateDocumentListeners();
      this.#markActiveThreadResponseSeen();
    }
  }
  /**
   * Escape is handled while a thread is open or comment mode is on. The
   * listener is registered in the capture phase so that, in comment mode, the
   * first Escape exits the mode before any panel-level Escape handling (or the
   * drawer toggle) sees it. When neither applies the listener is removed and
   * Escape keeps its default DevTools behavior.
   */
  #updateDocumentListeners() {
    const isShowing = this.isShowing();
    if (isShowing && (this.#activeThreadId || this.#commentManager.isCommentMode())) {
      document.addEventListener("keydown", this.#onKeyDown, { capture: true });
    } else {
      document.removeEventListener("keydown", this.#onKeyDown, { capture: true });
    }
    if (isShowing && this.#activeThreadId) {
      document.addEventListener("click", this.#onClickOutside, { capture: true });
    } else {
      document.removeEventListener("click", this.#onClickOutside, { capture: true });
    }
  }
  #removeDocumentListeners() {
    document.removeEventListener("keydown", this.#onKeyDown, { capture: true });
    document.removeEventListener("click", this.#onClickOutside, { capture: true });
  }
  /**
   * The open thread shows the agent response, so the developer has seen it.
   */
  #markActiveThreadResponseSeen() {
    if (!this.#activeThreadId) {
      return;
    }
    this.#commentManager.getCommentThread(this.#activeThreadId)?.markResponseSeen();
  }
  constructor(element, [commentManager], view = DEFAULT_VIEW8) {
    super(element, { useShadowDom: false });
    this.#view = view;
    this.#commentManager = commentManager;
    this.#commentOverlayManager = new Comments.CommentOverlayManager.CommentOverlayManager(
      this.#commentManager
    );
  }
  setOverlayManagerForTest(overlayManager) {
    this.#commentOverlayManager = overlayManager;
  }
  wasShown() {
    super.wasShown();
    this.#commentOverlayManager.start();
    this.#commentOverlayManager.addEventListener(
      Comments.CommentOverlayManager.Events.POSITIONS_UPDATED,
      this.#onPositionsUpdated,
      this
    );
    this.#commentOverlayManager.addEventListener(
      Comments.CommentOverlayManager.Events.HOVER_HIGHLIGHT_CHANGED,
      this.#onHoverHighlightChanged,
      this
    );
    this.#commentManager.addEventListener(
      CommentManager.CommentManager.Events.COMMENT_THREADS_CHANGED,
      this.#onStateChanged,
      this
    );
    this.#commentManager.addEventListener(
      CommentManager.CommentManager.Events.COMMENT_MODE_CHANGED,
      this.#onCommentModeChanged,
      this
    );
    this.#commentManager.addEventListener(
      CommentManager.CommentManager.Events.AGENT_ATTACHED_CHANGED,
      this.#onAgentAttachedChanged,
      this
    );
    this.#updateDocumentListeners();
    this.requestUpdate();
  }
  willHide() {
    this.#clearCloseTimeout();
    this.#clearHover();
    this.#commentOverlayManager.removeEventListener(
      Comments.CommentOverlayManager.Events.POSITIONS_UPDATED,
      this.#onPositionsUpdated,
      this
    );
    this.#commentOverlayManager.removeEventListener(
      Comments.CommentOverlayManager.Events.HOVER_HIGHLIGHT_CHANGED,
      this.#onHoverHighlightChanged,
      this
    );
    this.#commentManager.removeEventListener(
      CommentManager.CommentManager.Events.COMMENT_THREADS_CHANGED,
      this.#onStateChanged,
      this
    );
    this.#commentManager.removeEventListener(
      CommentManager.CommentManager.Events.COMMENT_MODE_CHANGED,
      this.#onCommentModeChanged,
      this
    );
    this.#commentManager.removeEventListener(
      CommentManager.CommentManager.Events.AGENT_ATTACHED_CHANGED,
      this.#onAgentAttachedChanged,
      this
    );
    this.#commentOverlayManager.stop();
    this.#syncActiveThreadFromManager();
    this.#removeDocumentListeners();
    super.willHide();
  }
  #clearCloseTimeout() {
    if (this.#closeTimeoutId !== null) {
      window.clearTimeout(this.#closeTimeoutId);
      this.#closeTimeoutId = null;
    }
  }
  #clearHoverHideTimeout() {
    if (this.#hoverHideTimeoutId !== null) {
      window.clearTimeout(this.#hoverHideTimeoutId);
      this.#hoverHideTimeoutId = null;
    }
  }
  #clearHover() {
    this.#clearHoverHideTimeout();
    this.#hoveredThreadId = null;
  }
  #handlePinMouseEnter = (threadId) => {
    this.#clearHoverHideTimeout();
    if (threadId === this.#activeThreadId) {
      if (this.#hoveredThreadId) {
        this.#clearHover();
        this.requestUpdate();
      }
      return;
    }
    if (this.#hoveredThreadId === threadId) {
      return;
    }
    this.#hoveredThreadId = threadId;
    this.requestUpdate();
  };
  #scheduleHoverHide = () => {
    if (!this.#hoveredThreadId) {
      return;
    }
    this.#clearHoverHideTimeout();
    this.#hoverHideTimeoutId = window.setTimeout(() => {
      this.#hoverHideTimeoutId = null;
      this.#hoveredThreadId = null;
      this.requestUpdate();
    }, HOVER_HIDE_DELAY_MS);
  };
  #handlePopupMouseEnter = () => {
    this.#clearHoverHideTimeout();
  };
  #handlePopupInteract = () => {
    if (!this.#hoveredThreadId) {
      return;
    }
    if (this.#getThread(this.#activeThreadId)?.status === "DRAFT") {
      return;
    }
    this.#setActiveThreadId(this.#hoveredThreadId);
    this.requestUpdate();
  };
  #onAgentAttachedChanged(event) {
    if (!event.data) {
      this.#setActiveThreadId(null);
    }
    this.requestUpdate();
  }
  #onCommentModeChanged(event) {
    const isModeActive = event.data;
    if (!isModeActive) {
      this.#setActiveThreadId(null);
    }
    this.#updateDocumentListeners();
    const action5 = UI10.ActionRegistry.ActionRegistry.instance().getAction(
      "comments.toggle-comment-mode"
    );
    action5?.setToggled(isModeActive);
    this.requestUpdate();
  }
  #syncActiveThreadFromManager() {
    const draftThread = this.#commentManager.getCommentThreads().find((t) => t.status === "DRAFT");
    if (draftThread) {
      this.#setActiveThreadId(draftThread.id);
    } else if (this.#activeThreadId && !this.#commentManager.getCommentThread(this.#activeThreadId)) {
      this.#setActiveThreadId(null);
    }
    const hoveredThread = this.#getThread(this.#hoveredThreadId);
    if (this.#hoveredThreadId && (!hoveredThread || hoveredThread.status === "RESOLVED")) {
      this.#clearHover();
    }
  }
  #onPositionsUpdated(event) {
    this.#syncActiveThreadFromManager();
    if (event.data.isRealtimeSync && this.isShowing() && this.#trySynchronousRender()) {
      return;
    }
    this.requestUpdate();
  }
  #onHoverHighlightChanged() {
    this.#syncActiveThreadFromManager();
    if (this.isShowing() && this.#trySynchronousRender()) {
      return;
    }
    this.requestUpdate();
  }
  #onStateChanged() {
    this.#syncActiveThreadFromManager();
    this.#markActiveThreadResponseSeen();
    this.requestUpdate();
  }
  #trySynchronousRender() {
    if (!this.#commentManager.isAgentAttached()) {
      this.#renderDisconnectedView();
      return true;
    }
    const activeThread = this.#getThread(this.#activeThreadId);
    const hoveredThread = this.#getThread(this.#hoveredThreadId);
    const title = this.#getCachedTitle(activeThread);
    const hoveredTitle = this.#getCachedTitle(hoveredThread);
    if (!title || !hoveredTitle) {
      return false;
    }
    this.#renderView(activeThread, title, hoveredThread, hoveredTitle);
    return true;
  }
  #getCachedTitle(thread) {
    return thread ? this.#titleCache.get(thread.anchor) : { text: "" };
  }
  async #getOrComputeTitle(thread) {
    const cached = this.#getCachedTitle(thread);
    if (cached || !thread) {
      return cached ?? { text: "" };
    }
    const title = await computeCommentTitle(thread.anchor);
    this.#titleCache.set(thread.anchor, title);
    return title;
  }
  #handlePinClick = (threadId) => {
    if (this.#activeThreadId === threadId) {
      this.#handleCloseCommentThread();
      return;
    }
    this.#commentOverlayManager.clearDraftThreads();
    this.#setActiveThreadId(threadId);
    this.requestUpdate();
  };
  #handleCloseCommentThread = () => {
    if (!this.#activeThreadId) {
      return;
    }
    const thread = this.#commentManager.getCommentThread(this.#activeThreadId);
    if (thread?.status === "DRAFT") {
      this.#commentOverlayManager.clearDraftThreads();
    }
    this.#setActiveThreadId(null);
    this.requestUpdate();
  };
  /**
   * Escape priority: an open thread closes first; otherwise, in comment mode,
   * Escape exits comment mode. Open dialogs keep handling their own Escape.
   */
  #onKeyDown = (event) => {
    if (event.key !== "Escape" || event.isComposing || !UI10.KeyboardShortcut.KeyboardShortcut.hasNoModifiers(event) || UI10.Dialog.Dialog.hasInstance()) {
      return;
    }
    if (this.#activeThreadId) {
      event.consume(true);
      this.#handleCloseCommentThread();
      return;
    }
    if (this.#commentManager.isCommentMode()) {
      event.consume(true);
      setCommentModeByUser(this.#commentManager, false);
    }
  };
  #onClickOutside = (event) => {
    if (!this.#activeThreadId || isEventInsidePopupOrPin(event)) {
      return;
    }
    this.#handleCloseCommentThread();
  };
  #renderDisconnectedView() {
    const noopActions = {
      onAddComment: () => {
      },
      onDeleteQueuedComment: () => {
      },
      onQueueComment: () => {
      },
      onSaveEdit: () => {
      },
      onStartEdit: () => {
      }
    };
    this.#view(
      {
        pins: [],
        activeHighlight: null,
        hoverHighlight: null,
        commentMode: false,
        onPinClick: this.#handlePinClick,
        onPinMouseEnter: this.#handlePinMouseEnter,
        onPinMouseLeave: this.#scheduleHoverHide,
        onPopupMouseEnter: this.#handlePopupMouseEnter,
        onPopupMouseLeave: this.#scheduleHoverHide,
        onPopupInteract: this.#handlePopupInteract,
        activeThread: null,
        activePin: null,
        title: { text: "" },
        hoveredThread: null,
        hoveredPin: null,
        hoveredHighlight: null,
        hoveredTitle: { text: "" },
        hoveredActions: noopActions,
        ...noopActions
      },
      void 0,
      this.contentElement
    );
  }
  #createThreadActions(thread) {
    return {
      onAddComment: (text) => {
        if (!thread) {
          return;
        }
        thread.sendToAgent(text);
        this.#scheduleAutoClose(thread.id);
      },
      onDeleteQueuedComment: () => {
        if (!thread) {
          return;
        }
        this.#commentOverlayManager.removeCommentThread(thread.id);
      },
      onQueueComment: (text) => {
        if (!thread) {
          return;
        }
        thread.save(text);
        this.#scheduleAutoClose(thread.id);
      },
      onSaveEdit: (text) => {
        if (!thread) {
          return;
        }
        thread.editComment(text);
      },
      onStartEdit: () => this.#clearCloseTimeout()
    };
  }
  #renderView(activeThread, title, hoveredThread, hoveredTitle) {
    const pins = this.#commentOverlayManager.getPinPositions().map(
      (pin) => !pin.visible && pin.id === activeThread?.id ? { ...pin, visible: true } : pin
    );
    const findPin = (thread) => thread ? pins.find((p) => p.id === thread.id) ?? null : null;
    const findHighlight = (thread) => thread ? this.#commentOverlayManager.getHighlight(thread.id) ?? null : null;
    const viewInput = {
      pins,
      activeHighlight: findHighlight(activeThread),
      hoverHighlight: this.#commentOverlayManager.getHoverHighlight(),
      commentMode: this.#commentManager.isCommentMode(),
      onPinClick: this.#handlePinClick,
      onPinMouseEnter: this.#handlePinMouseEnter,
      onPinMouseLeave: this.#scheduleHoverHide,
      onPopupMouseEnter: this.#handlePopupMouseEnter,
      onPopupMouseLeave: this.#scheduleHoverHide,
      onPopupInteract: this.#handlePopupInteract,
      activeThread,
      activePin: findPin(activeThread),
      fallbackPosition: this.#fallbackPosition,
      title,
      hoveredThread,
      hoveredPin: findPin(hoveredThread),
      hoveredHighlight: findHighlight(hoveredThread),
      hoveredTitle,
      hoveredActions: this.#createThreadActions(hoveredThread),
      ...this.#createThreadActions(activeThread)
    };
    this.#view(viewInput, void 0, this.contentElement);
  }
  #scheduleAutoClose(threadId) {
    this.#clearCloseTimeout();
    this.#closeTimeoutId = window.setTimeout(() => {
      this.#closeTimeoutId = null;
      if (this.#activeThreadId === threadId) {
        this.#setActiveThreadId(null);
        this.requestUpdate();
      }
    }, AUTO_CLOSE_DELAY_MS);
  }
  async performUpdate(signal) {
    if (!this.#commentManager.isAgentAttached()) {
      this.#renderDisconnectedView();
      return;
    }
    const activeThread = this.#getThread(this.#activeThreadId);
    const hoveredThread = this.#getThread(this.#hoveredThreadId);
    let title = this.#getCachedTitle(activeThread);
    let hoveredTitle = this.#getCachedTitle(hoveredThread);
    if (!title || !hoveredTitle) {
      [title, hoveredTitle] = await Promise.all([
        this.#getOrComputeTitle(activeThread),
        this.#getOrComputeTitle(hoveredThread)
      ]);
      signal?.throwIfAborted();
    }
    this.#renderView(activeThread, title, hoveredThread, hoveredTitle);
  }
  openThread(threadId, fallbackPosition) {
    this.#clearCloseTimeout();
    this.#commentOverlayManager.clearDraftThreads();
    this.#setActiveThreadId(threadId);
    this.#fallbackPosition = fallbackPosition ?? null;
    this.requestUpdate();
  }
  /**
   * Opens a draft comment anchored to `element`. Comment mode must already be
   * active.
   * @returns whether a draft comment was created.
   */
  addCommentAt(element, coordinates) {
    return this.#commentOverlayManager.handleElementClick(element, coordinates);
  }
};
var widgetInstance = null;
function getOrCreateOverlayWidget(commentManager) {
  if (!widgetInstance) {
    const cm = commentManager ?? Root2.DevToolsContext.globalInstance().get(
      CommentManager.CommentManager.CommentManager
    );
    widgetInstance = new CommentsOverlayWidget(void 0, [cm]);
    widgetInstance.markAsRoot();
    widgetInstance.show(document.body);
  }
  return widgetInstance;
}
var ThreadRevealer = class {
  async reveal({ thread, position }) {
    const panelId = Comments.CommentAnchorResolver.extractPanelId(thread.anchor.vePath);
    if (panelId && UI10.InspectorView.InspectorView.instance().hasPanel(panelId)) {
      await UI10.ViewManager.ViewManager.instance().showView(panelId, true, true);
    }
    const element = Comments.CommentAnchorResolver.rematchCommentAnchor(thread);
    thread.setOrphaned(!element);
    if (element) {
      element.scrollIntoView({ block: "center", inline: "nearest", behavior: "smooth" });
    }
    const overlay = getOrCreateOverlayWidget();
    overlay.openThread(thread.id, position);
  }
};
function revealCommentsDrawerView(enteringCommentMode) {
  const viewManager = UI10.ViewManager.ViewManager.instance();
  if (!viewManager.hasView(COMMENTS_VIEW_ID)) {
    return;
  }
  if (enteringCommentMode) {
    if (!UI10.InspectorView.InspectorView.maybeGetInspectorViewInstance()?.drawerVisible()) {
      return;
    }
    void viewManager.resolveLocation(viewManager.locationNameForViewId(COMMENTS_VIEW_ID)).then((location) => {
      return location?.showView(
        viewManager.view(COMMENTS_VIEW_ID),
        void 0,
        false,
        /* omitFocus */
        true,
        /* shouldSelectTab */
        false
      );
    });
    return;
  }
  void viewManager.showView(
    COMMENTS_VIEW_ID,
    /* userGesture */
    true
  );
}
function setCommentModeByUser(commentManager, active) {
  getOrCreateOverlayWidget(commentManager);
  if (commentManager.isCommentMode() !== active) {
    commentManager.setCommentMode(active);
    revealCommentsDrawerView(active);
  }
}
var ActionDelegate = class {
  #commentManager;
  constructor(commentManager) {
    this.#commentManager = commentManager ?? Root2.DevToolsContext.globalInstance().get(
      CommentManager.CommentManager.CommentManager
    );
  }
  handleAction(_context, actionId) {
    if (actionId === "comments.toggle-comment-mode") {
      if (!this.#commentManager.isAgentAttached()) {
        return false;
      }
      setCommentModeByUser(this.#commentManager, !this.#commentManager.isCommentMode());
      return true;
    }
    return false;
  }
  static resetForTest() {
    if (widgetInstance) {
      widgetInstance.detach();
      widgetInstance = null;
    }
  }
};
var menusWithAddComment = /* @__PURE__ */ new WeakSet();
var ContextMenuProvider = class {
  appendApplicableItems(event, contextMenu, target) {
    if (menusWithAddComment.has(contextMenu) || !Root2.Runtime.hostConfig.devToolsComments?.enabled || !(target instanceof HTMLElement) || !(event instanceof MouseEvent)) {
      return;
    }
    const commentManager = UI10.Widget.lookupUniverseForElement(target)?.commentManager;
    const coordinates = { clientX: event.clientX, clientY: event.clientY };
    if (!commentManager?.isAgentAttached() || !Comments.CommentAnchorResolver.resolveCommentAnchorElement(target, coordinates)) {
      return;
    }
    menusWithAddComment.add(contextMenu);
    contextMenu.annotationSection().appendItem(i18nString8(UIStrings8.addComment), () => {
      setCommentModeByUser(commentManager, true);
      getOrCreateOverlayWidget(commentManager).addCommentAt(target, coordinates);
    }, { jslogContext: "add-comment" });
  }
};
var ButtonProvider = class {
  #button;
  #commentManager;
  constructor(commentManager) {
    this.#commentManager = commentManager ?? Root2.DevToolsContext.globalInstance().get(
      CommentManager.CommentManager.CommentManager
    );
    const action5 = UI10.ActionRegistry.ActionRegistry.instance().getAction("comments.toggle-comment-mode");
    action5.setEnabled(this.#commentManager.isAgentAttached());
    this.#button = UI10.Toolbar.Toolbar.createActionButton(action5);
    this.#button.setVisible(this.#commentManager.isAgentAttached());
    this.#commentManager.addEventListener(
      CommentManager.CommentManager.Events.AGENT_ATTACHED_CHANGED,
      (event) => {
        action5.setEnabled(event.data);
        this.#button.setVisible(event.data);
      }
    );
  }
  item() {
    return this.#button;
  }
};

// ../../front_end/panels/common/CommentsStatusBarPill.ts
var CommentsStatusBarPill_exports = {};
__export(CommentsStatusBarPill_exports, {
  CommentsStatusBarPill: () => CommentsStatusBarPill,
  DEFAULT_VIEW: () => DEFAULT_VIEW9
});
import * as i18n21 from "../../core/i18n/i18n.js";
import * as CommentManager3 from "../../models/comment_manager/comment_manager.js";
import * as UI11 from "../../ui/legacy/legacy.js";
import * as Lit4 from "../../ui/lit/lit.js";
import * as VisualLogging4 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/common/commentsStatusBarPill.css.js
var commentsStatusBarPill_css_default = `/*
 * Copyright 2026 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .comments-counter-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    height: var(--sys-size-7);
    min-width: var(--sys-size-8);
    width: fit-content;
    padding: 0 var(--sys-size-3);
    border-radius: var(--sys-shape-corner-full);
    background-color: var(--sys-color-primary);
    color: var(--sys-color-on-primary);
    font-size: var(--sys-typescale-body5-size);
    font-weight: var(--ref-typeface-weight-bold);
    line-height: var(--sys-size-7);
  }

  .devtools-pill:disabled .comments-counter-badge,
  .devtools-pill[aria-disabled="true"] .comments-counter-badge {
    background-color: var(--sys-color-state-disabled-container);
    color: var(--sys-color-state-disabled);
  }
}

/*# sourceURL=${import.meta.resolve("./commentsStatusBarPill.css")} */`;

// ../../front_end/panels/common/CommentsStatusBarPill.ts
var UIStrings9 = {
  /**
   * @description Button text for the comments status bar pill. Clicking it opens the Comments panel.
   */
  viewComments: "View comments",
  /**
   * @description Button text for the comments status bar pill when the AI agent has responded to some
   * comments and the user has not seen these responses yet. Clicking it opens the Comments panel.
   * @example {2} PH1
   */
  viewCommentsWithCount: "View comments ({PH1})"
};
var str_9 = i18n21.i18n.registerUIStrings("panels/common/CommentsStatusBarPill.ts", UIStrings9);
var i18nString9 = i18n21.i18n.getLocalizedString.bind(void 0, str_9);
var { html: html11, render: render10 } = Lit4;
var DEFAULT_VIEW9 = (input, _output, target) => {
  const tooltip = input.threads.flatMap((thread) => thread.comments.map((comment) => comment.text)).join("\n");
  render10(html11`
    <style>${commentsStatusBarPill_css_default}</style>
    ${input.threads.length <= 0 ? Lit4.nothing : html11`
      <button
        class="devtools-pill"
        title=${tooltip}
        aria-label=${input.unseenResponseCount > 0 ? i18nString9(UIStrings9.viewCommentsWithCount, { PH1: input.unseenResponseCount }) : i18nString9(UIStrings9.viewComments)}
        ?disabled=${input.disabled}
        @click=${input.onPillClick}
        jslog=${VisualLogging4.action("comments-status-bar-pill").track({ click: true })}>
        <span>${i18nString9(UIStrings9.viewComments)}</span>
        ${input.unseenResponseCount > 0 ? html11`
          <span class="comments-counter-badge">${input.unseenResponseCount}</span>
        ` : Lit4.nothing}
      </button>
    `}
  `, target);
};
var CommentsStatusBarPill = class extends UI11.Widget.Widget {
  static INJECT = [CommentManager3.CommentManager.CommentManager];
  #view;
  #commentManager;
  constructor(element, [commentManager], view = DEFAULT_VIEW9) {
    super(element);
    this.#view = view;
    this.#commentManager = commentManager;
  }
  #onThreadsChanged() {
    this.requestUpdate();
  }
  wasShown() {
    super.wasShown();
    this.#commentManager.addEventListener(
      CommentManager3.CommentManager.Events.COMMENT_THREADS_CHANGED,
      this.#onThreadsChanged,
      this
    );
    this.#commentManager.addEventListener(
      CommentManager3.CommentManager.Events.AGENT_ATTACHED_CHANGED,
      this.#onThreadsChanged,
      this
    );
    this.requestUpdate();
  }
  willHide() {
    this.#commentManager.removeEventListener(
      CommentManager3.CommentManager.Events.COMMENT_THREADS_CHANGED,
      this.#onThreadsChanged,
      this
    );
    this.#commentManager.removeEventListener(
      CommentManager3.CommentManager.Events.AGENT_ATTACHED_CHANGED,
      this.#onThreadsChanged,
      this
    );
    super.willHide();
  }
  performUpdate() {
    const threads = this.#commentManager.isAgentAttached() ? this.#commentManager.getCommentThreads().filter((thread) => thread.status !== "DRAFT") : [];
    const viewInput = {
      threads,
      unseenResponseCount: threads.filter((thread) => thread.status === "RESOLVED" && !thread.responseSeen).length,
      onPillClick: this.#handlePillClick
    };
    this.#view(viewInput, void 0, this.contentElement);
  }
  #handlePillClick = () => {
    void UI11.ViewManager.ViewManager.instance().showView("comments");
  };
};

// ../../front_end/panels/common/StateChangesStatusBarPills.ts
var StateChangesStatusBarPills_exports = {};
__export(StateChangesStatusBarPills_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW10,
  StateChangesStatusBarPills: () => StateChangesStatusBarPills
});
import * as i18n23 from "../../core/i18n/i18n.js";
import * as DevToolsState from "../../models/devtools_state/devtools_state.js";
import * as EmulationModel from "../../models/emulation/emulation.js";
import * as Buttons5 from "../../ui/components/buttons/buttons.js";
import * as UI12 from "../../ui/legacy/legacy.js";
import { Directives as Directives6, html as html12, nothing as nothing8, render as render11 } from "../../ui/lit/lit.js";
import * as VisualLogging5 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/common/stateChangesStatusBarPills.css.js
var stateChangesStatusBarPills_css_default = `/*
 * Copyright 2026 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  :scope {
    position: relative;
    display: flex;
    /* Overrides \\'flex: none\\' of the status bar items, so that the pills take the free width. */
    flex: auto;
    gap: var(--sys-size-5);
    min-width: 0;
  }

  /* In a narrow status bar, the pills that do not fit are cut off, and "Reset all" stays visible.
   * \\'hidden\\' and not \\'clip\\', so that a cut-off reset button scrolls into view when it gets the focus. */
  .pills {
    display: flex;
    gap: var(--sys-size-5);
    min-width: 0;
    overflow: hidden;
  }

  .pill {
    flex: none;
    gap: var(--sys-size-2);
    padding-block: 0;
    padding-inline: 0 var(--sys-size-2);

    &:has(> .pill-label:hover) {
      background-color: var(--sys-color-state-hover-on-subtle);
    }

    &:has(> .pill-label:active) {
      background-color: var(--sys-color-state-ripple-neutral-on-subtle);
    }

    &:has(> .pill-label:focus-visible) {
      outline: var(--sys-size-2) solid var(--sys-color-state-focus-ring);
      outline-offset: calc(-1 * var(--sys-size-2));
    }
  }

  .pill-label {
    all: unset;
    align-self: stretch;
    display: inline-flex;
    align-items: center;
    padding-inline-start: var(--sys-size-4);
    cursor: pointer;
  }

  .more-pills,
  .reset-all {
    flex: none;
    align-self: center;
    /* The button is higher than the pills. The negative margin stops it from making the status bar higher. */
    margin-block: calc(-1 * var(--sys-size-3));
  }

  .collapsed {
    position: absolute;
    inset-inline-start: 0;
    visibility: hidden;
    pointer-events: none;
  }

  .reset-all {
    margin-inline-start: auto;
  }
}

/*# sourceURL=${import.meta.resolve("./stateChangesStatusBarPills.css")} */`;

// ../../front_end/panels/common/StateChangesStatusBarPills.ts
var UIStrings10 = {
  /**
   * @description Text of a pill in the status bar at the bottom of DevTools. The pill tells the user
   * that the CPU of the inspected page is throttled. The placeholder is the slowdown factor of the CPU.
   * @example {4} PH1
   */
  cpuThrottling: "CPU ({PH1}\xD7)",
  /**
   * @description Tooltip and accessible name of the button in the CPU throttling pill in the status bar at
   * the bottom of DevTools. Clicking the button turns off CPU throttling on the inspected page.
   */
  stopCpuThrottling: "Stop CPU throttling",
  /**
   * @description Text of a pill in the status bar at the bottom of DevTools. The pill tells the user
   * that the network of the inspected page is throttled or offline. The placeholder is the name of
   * the network throttling preset.
   * @example {3G} PH1
   */
  networkThrottling: "Network ({PH1})",
  /**
   * @description Tooltip and accessible name of the button in the network throttling pill in the
   * status bar at the bottom of DevTools. Clicking the button turns off network throttling and
   * offline mode on the inspected page.
   */
  resetNetworkThrottling: "Reset network throttling",
  /**
   * @description Text of a pill in the status bar at the bottom of DevTools. The pill tells the user
   * that the browser user agent string is overridden. The placeholder is the user agent preset name
   * or "Custom".
   * @example {Googlebot} PH1
   */
  userAgent: "User agent ({PH1})",
  /**
   * @description Label shown inside the user agent pill in the status bar at the bottom of DevTools
   * when the overridden user agent string does not match a built-in preset.
   */
  customUserAgent: "Custom",
  /**
   * @description Tooltip and accessible name of the button in the user agent pill in the status bar
   * at the bottom of DevTools. Clicking the button restores the default browser user agent.
   */
  resetUserAgent: "Reset user agent",
  /**
   * @description Text of a pill in the status bar at the bottom of DevTools. The pill tells the user
   * that local network overrides are active for the current domain. The placeholder is the number
   * of override files for the current domain.
   * @example {3} PH1
   */
  localOverrides: "Overrides ({PH1})",
  /**
   * @description Tooltip and accessible name of the button in the local overrides pill in the status
   * bar at the bottom of DevTools. Clicking the button disables local network overrides.
   */
  disableLocalOverrides: "Disable local overrides",
  /**
   * @description Text of a pill in the status bar at the bottom of DevTools. The pill tells the user
   * that the browser cache is disabled while DevTools is open.
   */
  cacheDisabled: "Cache disabled",
  /**
   * @description Tooltip and accessible name of the button in the disabled-cache pill in the status bar at
   * the bottom of DevTools. Clicking the button turns the browser cache back on.
   */
  enableCache: "Enable cache",
  /**
   * @description Text of a pill in the status bar at the bottom of DevTools. The pill tells the user
   * that JavaScript is disabled on the inspected page.
   */
  javaScriptDisabled: "JavaScript disabled",
  /**
   * @description Tooltip and accessible name of the button in the disabled-JavaScript pill in the status
   * bar at the bottom of DevTools. Clicking the button turns JavaScript back on for the inspected page.
   */
  enableJavaScript: "Enable JavaScript",
  /**
   * @description Text of a status bar pill showing how many rendering settings are changed.
   * @example {2} PH1
   */
  rendering: "Rendering ({PH1})",
  /**
   * @description Tooltip and accessible name of the status bar button that resets all rendering settings.
   */
  resetRendering: "Reset rendering",
  /**
   * @description Menu item in the status bar Rendering pill that opens the setting for a CSS media feature.
   * @example {prefers-color-scheme} PH1
   */
  emulateCssMediaFeature: "Emulate CSS media feature {PH1}",
  /**
   * @description Menu item in the status bar Rendering pill that opens the automatic dark mode setting.
   */
  enableAutoDarkMode: "Enable automatic dark mode",
  /**
   * @description Label of a menu item in a submenu in the status bar at the bottom of DevTools.
   * Clicking it opens the panel or setting where the changed setting is configured.
   */
  inspectMenuItem: "Inspect",
  /**
   * @description Label of a menu item in a submenu in the status bar at the bottom of DevTools.
   * Clicking it resets the changed setting back to its default value.
   */
  resetMenuItem: "Reset",
  /**
   * @description Tooltip and accessible name of the button in the status bar at the bottom of DevTools.
   * The button opens a menu with the changed settings pills that do not fit.
   */
  morePills: "Show more",
  /**
   * @description Text and tooltip of a button in the status bar at the bottom of DevTools. The button
   * changes all settings that have a pill in the status bar back to their default values.
   */
  resetAll: "Reset all"
};
var str_10 = i18n23.i18n.registerUIStrings("panels/common/StateChangesStatusBarPills.ts", UIStrings10);
var i18nString10 = i18n23.i18n.getLocalizedString.bind(void 0, str_10);
var { classMap: classMap4, ifDefined: ifDefined3, ref: ref3, repeat: repeat4 } = Directives6;
var cpuThrottlingRateFormatter = i18n23.NumberFormatter.defineFormatter({ maximumFractionDigits: 1 });
function appendPillMenuItems(section2, menuItems) {
  for (const item3 of menuItems) {
    section2.appendItem(item3.title, item3.onSelect, {
      jslogContext: item3.jslogContext
    });
  }
}
function openPillMenu(event, pill, onOpen, onClosed) {
  const button = event.currentTarget;
  const rect = button.getBoundingClientRect();
  const menu = new UI12.ContextMenu.ContextMenu(event, {
    x: rect.left,
    y: rect.bottom,
    onSoftMenuClosed: onClosed
  });
  appendPillMenuItems(menu.defaultSection(), pill.menuItems);
  onOpen?.(pill.id);
  void menu.show();
}
function openShowMoreMenu(event, overflowPills, onOpen, onClosed) {
  const button = event.currentTarget;
  const rect = button.getBoundingClientRect();
  const menu = new UI12.ContextMenu.ContextMenu(event, {
    x: rect.left,
    y: rect.bottom,
    onSoftMenuClosed: onClosed
  });
  for (const pill of overflowPills) {
    const subMenu = menu.defaultSection().appendSubMenuItem(pill.title, false, pill.id);
    if (pill.menuItems.length > 0) {
      appendPillMenuItems(subMenu.defaultSection(), pill.menuItems);
    } else {
      subMenu.defaultSection().appendItem(i18nString10(UIStrings10.inspectMenuItem), pill.onReveal, {
        jslogContext: "inspect"
      });
    }
    subMenu.defaultSection().appendItem(i18nString10(UIStrings10.resetMenuItem), pill.onReset, {
      jslogContext: "reset"
    });
  }
  onOpen();
  void menu.show();
}
var DEFAULT_VIEW10 = (input, output, target) => {
  const overflowPills = input.pills.slice(input.visiblePillCount);
  const focusableElements = [];
  const handlePillClick = (event, pill) => {
    if (pill.menuItems.length > 0) {
      openPillMenu(event, pill, input.onPillMenuOpen, input.onPillMenuClosed);
    } else {
      pill.onReveal();
    }
  };
  const handlePillReset = (pill, index) => {
    const nextElement = focusableElements[index + 1];
    if (target.hasFocus() && nextElement instanceof HTMLElement) {
      nextElement.focus();
    }
    pill.onReset();
  };
  output.containerWidth = () => target.clientWidth;
  output.containerColumnGap = () => parseFloat(getComputedStyle(target).columnGap) || 0;
  output.pillWidths = [];
  render11(html12`
    <style>${stateChangesStatusBarPills_css_default}</style>
    ${input.pills.length === 0 ? nothing8 : html12`
      <div class="pills" ${ref3((element) => {
    output.pillsColumnGap = element ? () => parseFloat(getComputedStyle(element).columnGap) || 0 : void 0;
  })}>${repeat4(input.pills, (pill) => pill.id, (pill, index) => {
    const hasMenu = pill.menuItems.length > 0;
    const isExpanded = input.openMenuPillId === pill.id ? "true" : "false";
    return html12`
        <span
          ${ref3((element) => {
      if (element instanceof HTMLElement && output.pillWidths) {
        output.pillWidths[index] = () => element.offsetWidth;
      }
    })}
          class=${classMap4({ "devtools-pill": true, pill: true, collapsed: index >= input.visiblePillCount })}
          jslog=${VisualLogging5.item(pill.id)}>
          <button
            class="pill-label"
            type="button"
            aria-haspopup=${ifDefined3(hasMenu ? "menu" : void 0)}
            aria-expanded=${ifDefined3(hasMenu ? isExpanded : void 0)}
            jslog=${VisualLogging5.action("reveal").track({ click: true })}
            ${ref3((element) => {
      if (index < input.visiblePillCount) {
        focusableElements[index] = element;
      }
    })}
            @click=${(event) => handlePillClick(event, pill)}>${pill.title}</button>
          <devtools-button
            .iconName=${"cross"}
            .variant=${Buttons5.Button.Variant.ICON}
            .size=${Buttons5.Button.Size.MICRO}
            .title=${pill.resetTitle}
            .accessibleLabel=${pill.resetTitle}
            .jslogContext=${"reset"}
            @click=${() => handlePillReset(pill, index)}></devtools-button>
        </span>`;
  })}</div>
      <devtools-button
        ${ref3((element) => {
    output.moreButtonWidth = element instanceof HTMLElement ? () => element.offsetWidth : void 0;
    if (overflowPills.length > 0) {
      focusableElements[input.visiblePillCount] = element;
    }
  })}
        class=${classMap4({ "more-pills": true, collapsed: overflowPills.length === 0 })}
        .iconName=${"chevron-double-right"}
        .variant=${Buttons5.Button.Variant.ICON}
        .size=${Buttons5.Button.Size.SMALL}
        .title=${i18nString10(UIStrings10.morePills)}
        .accessibleLabel=${i18nString10(UIStrings10.morePills)}
        .accessibleExpanded=${input.showMoreMenuOpen}
        .jslogContext=${"more"}
        @click=${(event) => openShowMoreMenu(event, overflowPills, input.onShowMoreMenuOpen, input.onShowMoreMenuClosed)}></devtools-button>
      <devtools-button
        ${ref3((element) => {
    output.resetAllButtonWidth = element instanceof HTMLElement ? () => element.offsetWidth : void 0;
    focusableElements[input.visiblePillCount] = element;
  })}
        class="reset-all"
        .variant=${Buttons5.Button.Variant.TEXT}
        .title=${i18nString10(UIStrings10.resetAll)}
        .jslogContext=${"state-reset-all"}
        @click=${input.onResetAll}>${i18nString10(UIStrings10.resetAll)}</devtools-button>
    `}
  `, target, { container: { attributes: { jslog: `${VisualLogging5.section("state-changes")}` } } });
};
var PILL_CONFIGS = {
  [DevToolsState.State.StateKind.CPU_THROTTLING]: {
    title: (value) => i18nString10(UIStrings10.cpuThrottling, { PH1: cpuThrottlingRateFormatter.format(Number(value)) }),
    resetTitle: () => i18nString10(UIStrings10.stopCpuThrottling)
  },
  [DevToolsState.State.StateKind.NETWORK_THROTTLING]: {
    title: (value) => i18nString10(UIStrings10.networkThrottling, { PH1: String(value) }),
    resetTitle: () => i18nString10(UIStrings10.resetNetworkThrottling)
  },
  [DevToolsState.State.StateKind.USER_AGENT]: {
    title: (value) => {
      const preset = EmulationModel.UserAgentGroups.findUserAgentPreset(String(value));
      return i18nString10(UIStrings10.userAgent, { PH1: preset?.title ?? i18nString10(UIStrings10.customUserAgent) });
    },
    resetTitle: () => i18nString10(UIStrings10.resetUserAgent)
  },
  [DevToolsState.State.StateKind.LOCAL_OVERRIDES]: {
    title: (value) => i18nString10(UIStrings10.localOverrides, { PH1: value.length }),
    resetTitle: () => i18nString10(UIStrings10.disableLocalOverrides),
    menuItems: (value, stateManager) => value.map((file) => ({
      title: file,
      jslogContext: "devtools-override",
      onSelect: () => void stateManager.reveal(DevToolsState.State.StateKind.LOCAL_OVERRIDES, file)
    }))
  },
  [DevToolsState.State.StateKind.CACHE_DISABLED]: {
    title: () => i18nString10(UIStrings10.cacheDisabled),
    resetTitle: () => i18nString10(UIStrings10.enableCache)
  },
  [DevToolsState.State.StateKind.JAVASCRIPT_DISABLED]: {
    title: () => i18nString10(UIStrings10.javaScriptDisabled),
    resetTitle: () => i18nString10(UIStrings10.enableJavaScript)
  }
};
var RENDERING_MENU_ITEM_TITLES = {
  [DevToolsState.State.StateKind.AUTO_DARK_MODE]: () => i18nString10(UIStrings10.enableAutoDarkMode),
  [DevToolsState.State.StateKind.PREFERS_COLOR_SCHEME]: () => i18nString10(UIStrings10.emulateCssMediaFeature, { PH1: "prefers-color-scheme" }),
  [DevToolsState.State.StateKind.FORCED_COLORS]: () => i18nString10(UIStrings10.emulateCssMediaFeature, { PH1: "forced-colors" }),
  [DevToolsState.State.StateKind.PREFERS_CONTRAST]: () => i18nString10(UIStrings10.emulateCssMediaFeature, { PH1: "prefers-contrast" }),
  [DevToolsState.State.StateKind.PREFERS_REDUCED_MOTION]: () => i18nString10(UIStrings10.emulateCssMediaFeature, { PH1: "prefers-reduced-motion" })
};
function countFittingPills(pillWidths, maxWidth, gap) {
  let usedWidth = 0;
  for (let i = 0; i < pillWidths.length; i++) {
    usedWidth += pillWidths[i]() + (i > 0 ? gap : 0);
    if (usedWidth > maxWidth) {
      return i;
    }
  }
  return pillWidths.length;
}
var StateChangesStatusBarPills = class extends UI12.Widget.Widget {
  static INJECT = [DevToolsState.StateManager.StateManager];
  #view;
  #viewOutput = {};
  #stateManager;
  #resizeObserver = new ResizeObserver(() => {
    if (this.#updateVisiblePillCount()) {
      this.requestUpdate();
    }
  });
  #visiblePillCount = Infinity;
  #showMoreMenuOpen = false;
  #openMenuPillId;
  #onShowMoreMenuOpen = () => {
    if (!this.#showMoreMenuOpen) {
      this.#showMoreMenuOpen = true;
      this.requestUpdate();
    }
  };
  #onShowMoreMenuClosed = () => {
    if (this.#showMoreMenuOpen) {
      this.#showMoreMenuOpen = false;
      this.requestUpdate();
    }
  };
  #onPillMenuOpen = (pillId) => {
    if (this.#openMenuPillId !== pillId) {
      this.#openMenuPillId = pillId;
      this.requestUpdate();
    }
  };
  #onPillMenuClosed = () => {
    if (this.#openMenuPillId !== void 0) {
      this.#openMenuPillId = void 0;
      this.requestUpdate();
    }
  };
  constructor(element, [stateManager], view = DEFAULT_VIEW10) {
    super(element);
    this.#view = view;
    this.#stateManager = stateManager;
  }
  wasShown() {
    super.wasShown();
    this.#stateManager.addEventListener(DevToolsState.State.Events.STATE_CHANGED, this.requestUpdate, this);
    this.#resizeObserver.observe(this.contentElement);
    this.requestUpdate();
  }
  willHide() {
    this.#resizeObserver.disconnect();
    this.#stateManager.removeEventListener(DevToolsState.State.Events.STATE_CHANGED, this.requestUpdate, this);
    super.willHide();
  }
  performUpdate() {
    const pills = this.#toPills();
    const onResetAll = () => {
      for (const pill of pills) {
        pill.onReset();
      }
    };
    const renderView = () => {
      const visiblePillCount = Math.min(this.#visiblePillCount, pills.length);
      this.#view(
        {
          pills,
          visiblePillCount,
          showMoreMenuOpen: this.#showMoreMenuOpen,
          openMenuPillId: this.#openMenuPillId,
          onResetAll,
          onShowMoreMenuOpen: this.#onShowMoreMenuOpen,
          onShowMoreMenuClosed: this.#onShowMoreMenuClosed,
          onPillMenuOpen: this.#onPillMenuOpen,
          onPillMenuClosed: this.#onPillMenuClosed
        },
        this.#viewOutput,
        this.contentElement
      );
    };
    renderView();
    if (this.#updateVisiblePillCount()) {
      renderView();
    }
  }
  #updateVisiblePillCount() {
    const pillWidths = this.#viewOutput.pillWidths;
    if (!pillWidths?.length) {
      this.#visiblePillCount = Infinity;
      return false;
    }
    const containerWidth = this.#viewOutput.containerWidth?.();
    const moreButtonWidth = this.#viewOutput.moreButtonWidth?.();
    const resetAllButtonWidth = this.#viewOutput.resetAllButtonWidth?.();
    if (!containerWidth || !moreButtonWidth || !resetAllButtonWidth) {
      return false;
    }
    const containerColumnGap = this.#viewOutput.containerColumnGap?.() ?? 0;
    const pillsColumnGap = this.#viewOutput.pillsColumnGap?.() ?? 0;
    const maxWidth = containerWidth - resetAllButtonWidth - containerColumnGap;
    let nextCount = countFittingPills(pillWidths, maxWidth, pillsColumnGap);
    if (nextCount < pillWidths.length) {
      nextCount = countFittingPills(pillWidths, maxWidth - moreButtonWidth - containerColumnGap, pillsColumnGap);
    }
    const displayedCount = Math.min(this.#visiblePillCount, pillWidths.length);
    this.#visiblePillCount = nextCount < pillWidths.length ? nextCount : Infinity;
    return nextCount !== displayedCount;
  }
  #toPills() {
    const pills = [];
    const renderingKinds = [];
    for (const { kind, value } of this.#stateManager.nonDefaultStates()) {
      if (DevToolsState.State.isInStateKindGroup(kind, DevToolsState.State.RenderingStateKind)) {
        renderingKinds.push(kind);
      } else {
        pills.push(this.#toPill(kind, value));
      }
    }
    if (renderingKinds.length > 0) {
      pills.push(this.#toRenderingPill(renderingKinds));
    }
    return pills;
  }
  #toPill(kind, value) {
    const config = PILL_CONFIGS[kind];
    return {
      id: kind,
      title: config.title(value),
      resetTitle: config.resetTitle(),
      onReveal: () => void this.#stateManager.reveal(kind),
      onReset: () => this.#stateManager.reset(kind),
      menuItems: config.menuItems?.(value, this.#stateManager) ?? []
    };
  }
  #toRenderingPill(kinds) {
    return {
      id: "rendering",
      title: i18nString10(UIStrings10.rendering, { PH1: kinds.length }),
      resetTitle: i18nString10(UIStrings10.resetRendering),
      onReveal: () => void this.#stateManager.reveal(kinds[0]),
      onReset: () => {
        for (const kind of kinds) {
          this.#stateManager.reset(kind);
        }
      },
      menuItems: kinds.map((kind) => ({
        title: RENDERING_MENU_ITEM_TITLES[kind](),
        jslogContext: kind,
        onSelect: () => void this.#stateManager.reveal(kind)
      }))
    };
  }
};
export {
  AiCodeCompletionSummaryToolbar_exports as AiCodeCompletionSummaryToolbar,
  BadgeNotification,
  CPUThrottlingOption_exports as CPUThrottlingOption,
  CommentThreadWidget_exports as CommentThreadWidget,
  CommentsOverlayWidget_exports as CommentsOverlayWidget,
  CommentsStatusBarPill_exports as CommentsStatusBarPill,
  DOMLinkifier_exports as DOMLinkifier,
  ExtensionView_exports as ExtensionIframe,
  ExtensionPanel_exports as ExtensionPanel,
  ExtensionServer_exports as ExtensionServer,
  ExtensionView_exports as ExtensionView,
  GdpSignUpDialog,
  PersistenceUtils_exports as PersistenceUtils,
  PreviewFactory_exports as PreviewFactory,
  StateChangesStatusBarPills_exports as StateChangesStatusBarPills
};
//# sourceMappingURL=common.js.map

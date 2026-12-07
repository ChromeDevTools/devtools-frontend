// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
/* eslint-disable @devtools/no-lit-render-outside-of-view */

import * as i18n from '../../../core/i18n/i18n.js';
import type * as Platform from '../../../core/platform/platform.js';
import * as UI from '../../legacy/legacy.js';
import * as Lit from '../../lit/lit.js';
import * as Buttons from '../buttons/buttons.js';

import styles from './freDialog.css.js';

const {html, Directives: {ifDefined}} = Lit;

const UIStrings = {
  /**
   * @description Header text for the feature reminder dialog.
   */
  thingsToConsider: 'Things to consider',
  /**
   * @description Text for the learn more button in the feature reminder dialog.
   */
  learnMore: 'Learn more',
  /**
   * @description Text for the cancel button in the feature reminder dialog.
   */
  cancel: 'Cancel',
  /**
   * @description Text for the got it button in the feature reminder dialog.
   */
  gotIt: 'Got it',
} as const;

const str_ = i18n.i18n.registerUIStrings('ui/components/dialogs/FreDialog.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);

export interface FreDialogOptions {
  header: {
    iconName: string,
    text: Platform.UIString.LocalizedString,
  };
  reminderItems: Array<{
    iconName: string,
    content: Platform.UIString.LocalizedString|Lit.LitTemplate,
  }>;
  onLearnMoreClick: () => void;
  ariaLabel?: string;
  learnMoreButtonText?: string;
  learnMoreButtonAriaLabel?: string;
  jslogContext?: string;
  closeOnLearnMore?: boolean;
}

export class FreDialog {
  /**
   * Shows a modal feature-reminder dialog and returns whether the user confirmed.
   * Resolves `true` when the primary confirm button is clicked, and `false` on
   * cancel, Escape, outside click, or unexpected hide.
   *
   * - `closeOnLearnMore`: When `true`, resolves `false` and hides the dialog
   *   synchronously before invoking `onLearnMoreClick`.
   */
  static show({
    header,
    reminderItems,
    onLearnMoreClick,
    ariaLabel,
    learnMoreButtonText,
    learnMoreButtonAriaLabel,
    jslogContext,
    closeOnLearnMore,
  }: FreDialogOptions): Promise<boolean> {
    const dialog = new UI.Dialog.Dialog(jslogContext);
    if (ariaLabel) {
      dialog.setAriaLabel(ariaLabel);
    }
    dialog.contentElement.tabIndex = -1;
    const result = Promise.withResolvers<boolean>();
    // clang-format off
    Lit.render(html`
      <style>
        ${styles}
      </style>
      <div class="fre-disclaimer">
        <header>
          <div class="header-icon-container">
            <devtools-icon name=${header.iconName}></devtools-icon>
          </div>
          <h2 tabindex="-1">
            ${header.text}
          </h2>
        </header>
        <main class="reminder-container">
          <h3>${i18nString(UIStrings.thingsToConsider)}</h3>
          ${reminderItems.map(reminderItem => html`
            <div class="reminder-item">
              <devtools-icon class="reminder-icon" name=${reminderItem.iconName}></devtools-icon>
              <span>${reminderItem.content}</span>
            </div>
          `)}
        </main>
        <footer>
          <devtools-button
            @click=${() => {
              if (closeOnLearnMore) {
                result.resolve(false);
                dialog.hide();
              }
              onLearnMoreClick();
            }}
            .jslogContext=${'fre-disclaimer.learn-more'}
            .variant=${Buttons.Button.Variant.OUTLINED}
            .title=${learnMoreButtonAriaLabel ?? learnMoreButtonText ?? i18nString(UIStrings.learnMore)}
            aria-label=${ifDefined(learnMoreButtonAriaLabel)}>
            ${learnMoreButtonText ?? i18nString(UIStrings.learnMore)}
          </devtools-button>
          <div class="right-buttons">
            <devtools-button
              @click=${() => {
                // The order of operations are important here as hiding the dialog by
                // itself causes the promise to be resolved with `false` in `onHideCallback`.
                result.resolve(false);
                dialog.hide();
              }}
              .jslogContext=${'fre-disclaimer.cancel'}
              .variant=${Buttons.Button.Variant.TONAL}>
              ${i18nString(UIStrings.cancel)}
            </devtools-button>
            <devtools-button
              @click=${() => {
                // The order of operations are important here as hiding the dialog by
                // itself causes the promise to be resolved with `false` in `onHideCallback`.
                result.resolve(true);
                dialog.hide();
              }}
              .jslogContext=${'fre-disclaimer.continue'}
              .variant=${Buttons.Button.Variant.PRIMARY}>
              ${i18nString(UIStrings.gotIt)}
            </devtools-button>
          </div>
        </footer>
      </div>`, dialog.contentElement);
    // clang-format on

    dialog.setOutsideClickCallback(ev => {
      ev.consume(true);  // true = preventDefault()
      dialog.hide();
      result.resolve(false);
    });

    // This ensures that if the dialog gets hidden for any unexpected reason,
    // or if the user goes to another panel and comes back, that we resolve
    // rather than leave the promise dangling.
    dialog.setOnHideCallback(() => {
      result.resolve(false);
    });

    dialog.setSizeBehavior(UI.GlassPane.SizeBehavior.MEASURE_CONTENT);
    dialog.setDimmed(true);
    dialog.show();
    // Explicitly calling focus as `dialog.show()` does not put the FRE
    // dialog in focus.
    dialog.contentElement.focus();

    return result.promise;
  }

  private constructor() {
  }
}

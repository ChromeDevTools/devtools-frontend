// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import '../../../ui/kit/kit.js';
import '../../../ui/components/tooltips/tooltips.js';
import '../../../ui/components/buttons/buttons.js';
import '../../../ui/legacy/legacy.js';

import * as Common from '../../../core/common/common.js';
import * as Host from '../../../core/host/host.js';
import * as i18n from '../../../core/i18n/i18n.js';
import * as Platform from '../../../core/platform/platform.js';
import * as Buttons from '../../../ui/components/buttons/buttons.js';
import * as Dialogs from '../../../ui/components/dialogs/dialogs.js';
import * as ComponentHelpers from '../../../ui/components/helpers/helpers.js';
import type * as UI from '../../../ui/legacy/legacy.js';
import {html, type LitTemplate, nothing, render} from '../../../ui/lit/lit.js';

import exportTraceOptionsStyles from './exportTraceOptions.css.js';

const UIStrings = {
  /**
   * @description Dialog title for saving a performance trace in the Performance panel.
   */
  exportTraceOptionsDialogTitle: 'Save performance trace',
  /**
   * @description Tooltip text for the toolbar button that opens the save trace dialog in the Performance panel.
   */
  showExportTraceOptionsDialogTitle: 'Save trace…',
  /**
   * @description Checkbox label to include resource content when saving a trace in the Performance panel.
   */
  includeResourceContent: 'Include resource content',
  /**
   * @description Checkbox label to include script source maps when saving a trace in the Performance panel.
   */
  includeSourcemap: 'Include script source maps',
  /**
   * @description Checkbox label to include annotations when saving a trace in the Performance panel.
   */
  includeAnnotations: 'Include annotations',
  /**
   * @description Checkbox label to compress the saved trace with gzip in the Performance panel.
   */
  shouldCompress: 'Compress with gzip',
  /**
   * @description Link text to documentation explaining trace export options in the Performance panel.
   */
  explanation: 'Explanation',
  /**
   * @description Button label to save the trace in the Performance panel.
   */
  saveButtonTitle: 'Save',
  /**
   * @description Tooltip text explaining the privacy implications of including resource content when saving a trace in the Performance panel.
   */
  resourceContentPrivacyInfo: 'Includes the full content of all loaded HTML, CSS, and scripts (except extensions)',
  /**
   * @description Tooltip text explaining the privacy implications of including script source maps when saving a trace in the Performance panel.
   */
  sourceMapsContentPrivacyInfo: 'Includes available source maps, which may expose authored code',
  /**
   * @description Accessible label for the information button next to a checkbox
   * in the save trace dialog of the Performance panel.
   * @example {Includes available source maps, which may expose authored code} PH1
   */
  moreInfoWithDescription: 'More information: {PH1}',
} as const;

const str_ = i18n.i18n.registerUIStrings('panels/timeline/components/ExportTraceOptions.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);

export interface ExportTraceConfig {
  includeResourceContent: boolean;
  includeSourceMaps: boolean;
  addModifications: boolean;
  shouldCompress: boolean;
}

export interface ExportTraceOptionsState {
  dialogState: Dialogs.Dialog.DialogState;
  includeAnnotations: boolean;
  includeResourceContent: boolean;
  includeSourceMaps: boolean;
  shouldCompress: boolean;
}

export type CheckboxId = 'annotations'|'resource-content'|'script-source-maps'|'compress-with-gzip';
const checkboxesWithInfoDialog = new Set<CheckboxId>(['resource-content', 'script-source-maps']);

function accessibleLabelForInfoCheckbox(checkboxId: CheckboxId): string {
  if (checkboxId === 'script-source-maps') {
    return i18nString(UIStrings.moreInfoWithDescription, {PH1: i18nString(UIStrings.sourceMapsContentPrivacyInfo)});
  }

  if (checkboxId === 'resource-content') {
    return i18nString(UIStrings.moreInfoWithDescription, {PH1: i18nString(UIStrings.resourceContentPrivacyInfo)});
  }

  return '';
}

export interface ViewInput {
  buttonEnabled: boolean;
  dialogState: Dialogs.Dialog.DialogState;
  includeAnnotations: boolean;
  includeResourceContent: boolean;
  includeSourceMaps: boolean;
  shouldCompress: boolean;
  annotationsExist: boolean;
  onButtonDialogClick: () => void;
  onOptionChange: (option: CheckboxId, checked: boolean) => void;
  onExportClick: () => void;
}

export type View = (input: ViewInput, output: undefined, target: HTMLElement|DocumentFragment) => void;

export const DEFAULT_VIEW: View = (input, _output, target) => {
  const renderCheckbox = (
      checkboxId: CheckboxId,
      title: Common.UIString.LocalizedString,
      checked: boolean,
      jslogContext: string,
      disabled = false,
      ): LitTemplate => {
    // clang-format off
    return html`
      <div class='export-trace-options-row'>
        <devtools-checkbox
          title=${title}
          aria-label=${title}
          .checked=${checked}
          ?disabled=${disabled}
          .jslogContext=${jslogContext}
          @change=${(event: Event) => {
            const checkbox = event.currentTarget as UI.UIUtils.CheckboxLabel;
            input.onOptionChange(checkboxId, checkbox.checked);
          }}>
          ${title}
        </devtools-checkbox>
        ${checkboxesWithInfoDialog.has(checkboxId) ? html`
          <devtools-button
            aria-details=${`export-trace-tooltip-${checkboxId}`}
            .accessibleLabel=${accessibleLabelForInfoCheckbox(checkboxId)}
            class="pen-icon"
            .iconName=${'info'}
            .variant=${Buttons.Button.Variant.ICON}
          ></devtools-button>
        ` : nothing}
      </div>
    `;
    // clang-format on
  };

  const renderInfoTooltip = (checkboxId: CheckboxId): LitTemplate => {
    if (!checkboxesWithInfoDialog.has(checkboxId)) {
      return nothing;
    }

    const privacyInfo = checkboxId === 'resource-content' ? i18nString(UIStrings.resourceContentPrivacyInfo) :
                                                            i18nString(UIStrings.sourceMapsContentPrivacyInfo);

    // clang-format off
    return html`
      <devtools-tooltip
        variant="rich"
        id=${`export-trace-tooltip-${checkboxId}`}
      >
        <div class="info-tooltip-container">
          <p>${privacyInfo}</p>
        </div>
      </devtools-tooltip>
    `;
    // clang-format on
  };

  // clang-format off
  render(html`
    <style>${exportTraceOptionsStyles}</style>
    <devtools-button-dialog
      class="export-trace-dialog"
      @click=${input.onButtonDialogClick}
      .data=${{
        openOnRender: false,
        jslogContext: 'timeline.export-trace-options',
        variant: Buttons.Button.Variant.TOOLBAR,
        iconName: 'download',
        disabled: !input.buttonEnabled,
        iconTitle: i18nString(UIStrings.showExportTraceOptionsDialogTitle),
        horizontalAlignment: Dialogs.Dialog.DialogHorizontalAlignment.AUTO,
        closeButton: false,
        dialogTitle: i18nString(UIStrings.exportTraceOptionsDialogTitle),
        state: input.dialogState,
        closeOnESC: true,
      } as Dialogs.ButtonDialog.ButtonDialogData}>
      <div class='export-trace-options-content'>
        ${input.annotationsExist ? renderCheckbox(
            'annotations',
            i18nString(UIStrings.includeAnnotations),
            input.includeAnnotations,
            'timeline.export-trace-options.annotations-checkbox') : nothing}
        ${renderCheckbox(
            'resource-content',
            i18nString(UIStrings.includeResourceContent),
            input.includeResourceContent,
            'timeline.export-trace-options.resource-content-checkbox')}
        ${renderCheckbox(
            'script-source-maps',
            i18nString(UIStrings.includeSourcemap),
            input.includeSourceMaps,
            'timeline.export-trace-options.source-maps-checkbox',
            !input.includeResourceContent)}
        ${renderCheckbox(
            'compress-with-gzip',
            i18nString(UIStrings.shouldCompress),
            input.shouldCompress,
            'timeline.export-trace-options.should-compress-checkbox')}
        <div class='export-trace-options-row export-trace-options-row-last'>
          <div class="export-trace-explanation">
            <devtools-link
              href="https://developer.chrome.com/docs/devtools/performance/save-trace"
              class="devtools-link"
              .jslogContext=${'save-trace-explanation'}>
              ${i18nString(UIStrings.explanation)}
            </devtools-link>
          </div>
          <devtools-button
            class="setup-button"
            data-export-button
            @click=${input.onExportClick}
            .data=${{
              variant: Buttons.Button.Variant.PRIMARY,
              title: i18nString(UIStrings.saveButtonTitle),
            } as Buttons.Button.ButtonData}
          >${i18nString(UIStrings.saveButtonTitle)}</devtools-button>
        </div>
        ${renderInfoTooltip('resource-content')}
        ${renderInfoTooltip('script-source-maps')}
      </div>
    </devtools-button-dialog>
  `, target);
  // clang-format on
};

export class ExportTraceOptions extends HTMLElement {
  readonly #shadow = this.attachShadow({mode: 'open'});
  readonly #view: View;
  onExport?: (config: ExportTraceConfig) => Promise<void>;
  #buttonEnabled = false;
  #annotationsExist = false;

  static readonly #includeAnnotationsSettingString: string = 'export-performance-trace-include-annotations';
  static readonly #includeResourceContentSettingString: string = 'export-performance-trace-include-resources';
  static readonly #includeSourceMapsSettingString: string = 'export-performance-trace-include-sourcemaps';
  static readonly #shouldCompressSettingString: string = 'export-performance-trace-should-compress';

  readonly #includeAnnotationsSetting: Common.Settings.Setting<boolean> =
      Common.Settings.Settings.instance().createSetting(ExportTraceOptions.#includeAnnotationsSettingString, true,
                                                        Common.Settings.SettingStorageType.SESSION);
  readonly #includeResourceContentSetting: Common.Settings.Setting<boolean> =
      Common.Settings.Settings.instance().createSetting(ExportTraceOptions.#includeResourceContentSettingString, false,
                                                        Common.Settings.SettingStorageType.SESSION);
  readonly #includeSourceMapsSetting: Common.Settings.Setting<boolean> =
      Common.Settings.Settings.instance().createSetting(ExportTraceOptions.#includeSourceMapsSettingString, false,
                                                        Common.Settings.SettingStorageType.SESSION);
  readonly #shouldCompressSetting: Common.Settings.Setting<boolean> = Common.Settings.Settings.instance().createSetting(
      ExportTraceOptions.#shouldCompressSettingString, true, Common.Settings.SettingStorageType.SYNCED);

  #dialogState: Dialogs.Dialog.DialogState = Dialogs.Dialog.DialogState.COLLAPSED;
  #includeAnnotations = this.#includeAnnotationsSetting.get();
  #includeResourceContent = this.#includeResourceContentSetting.get();
  #includeSourceMaps = this.#includeSourceMapsSetting.get();
  #shouldCompress = this.#shouldCompressSetting.get();

  constructor(view: View = DEFAULT_VIEW) {
    super();
    this.#view = view;
  }

  connectedCallback(): void {
    this.#scheduleRender();
  }

  get buttonEnabled(): boolean {
    return this.#buttonEnabled;
  }

  set buttonEnabled(buttonEnabled: boolean) {
    if (this.#buttonEnabled === buttonEnabled) {
      return;
    }
    this.#buttonEnabled = buttonEnabled;
    this.#scheduleRender();
  }

  get annotationsExist(): boolean {
    return this.#annotationsExist;
  }

  set annotationsExist(annotationsExist: boolean) {
    if (this.#annotationsExist === annotationsExist) {
      return;
    }
    this.#annotationsExist = annotationsExist;
    this.#scheduleRender();
  }

  get state(): Readonly<ExportTraceOptionsState> {
    return {
      dialogState: this.#dialogState,
      includeAnnotations: this.#includeAnnotations,
      includeResourceContent: this.#includeResourceContent,
      includeSourceMaps: this.#includeSourceMaps,
      shouldCompress: this.#shouldCompress,
    };
  }

  #scheduleRender(): void {
    void ComponentHelpers.ScheduledRender.scheduleRender(this, this.#render);
  }

  #onOptionChange = (option: CheckboxId, checked: boolean): void => {
    this.#dialogState = Dialogs.Dialog.DialogState.EXPANDED;

    switch (option) {
      case 'annotations': {
        this.#includeAnnotations = checked;
        this.#includeAnnotationsSetting.set(checked);
        break;
      }
      case 'resource-content': {
        this.#includeResourceContent = checked;
        this.#includeResourceContentSetting.set(checked);

        // If `Include resource content` is checked off, cascade the change to `Include script source maps`.
        if (!checked) {
          this.#includeSourceMaps = false;
          this.#includeSourceMapsSetting.set(false);
        }
        break;
      }
      case 'script-source-maps': {
        this.#includeSourceMaps = checked;
        this.#includeSourceMapsSetting.set(checked);
        break;
      }
      case 'compress-with-gzip': {
        this.#shouldCompress = checked;
        this.#shouldCompressSetting.set(checked);
        break;
      }
      default:
        Platform.assertNever(option, `Unhandled option: ${option}`);
    }

    this.#scheduleRender();
  };

  #onButtonDialogClick = (): void => {
    if (this.#dialogState === Dialogs.Dialog.DialogState.EXPANDED) {
      return;
    }
    this.#dialogState = Dialogs.Dialog.DialogState.EXPANDED;
    this.#scheduleRender();
  };

  #onExportClick = (): void => {
    void this.#exportAndCollapse();
  };

  async #exportAndCollapse(): Promise<void> {
    // Calls passed onExport function with current settings.
    await this.onExport?.({
      includeResourceContent: this.#includeResourceContent,
      includeSourceMaps: this.#includeSourceMaps,
      // Note: this also includes track configuration ...
      addModifications: this.#includeAnnotations,
      shouldCompress: this.#shouldCompress,
    });

    Host.userMetrics.actionTaken(Host.UserMetrics.Action.PerfPanelTraceExported);
    this.#dialogState = Dialogs.Dialog.DialogState.COLLAPSED;
    this.#scheduleRender();
  }

  #render(): void {
    if (!ComponentHelpers.ScheduledRender.isScheduledRender(this)) {
      throw new Error('Export trace options dialog render was not scheduled');
    }

    this.#view(
        {
          buttonEnabled: this.#buttonEnabled,
          dialogState: this.#dialogState,
          includeAnnotations: this.#includeAnnotations,
          includeResourceContent: this.#includeResourceContent,
          includeSourceMaps: this.#includeSourceMaps,
          shouldCompress: this.#shouldCompress,
          annotationsExist: this.#annotationsExist,
          onButtonDialogClick: this.#onButtonDialogClick,
          onOptionChange: this.#onOptionChange,
          onExportClick: this.#onExportClick,
        },
        undefined,
        this.#shadow,
    );
  }
}

customElements.define('devtools-perf-export-trace-options', ExportTraceOptions);

declare global {
  interface HTMLElementTagNameMap {
    'devtools-perf-export-trace-options': ExportTraceOptions;
  }
}

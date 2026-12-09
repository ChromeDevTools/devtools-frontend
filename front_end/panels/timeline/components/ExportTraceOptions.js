// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import '../../../ui/kit/kit.js';
import '../../../ui/components/tooltips/tooltips.js';
import '../../../ui/components/buttons/buttons.js';
import * as Common from '../../../core/common/common.js';
import * as Host from '../../../core/host/host.js';
import * as i18n from '../../../core/i18n/i18n.js';
import * as Platform from '../../../core/platform/platform.js';
import * as Buttons from '../../../ui/components/buttons/buttons.js';
import * as Dialogs from '../../../ui/components/dialogs/dialogs.js';
import * as UI from '../../../ui/legacy/legacy.js';
import { html, nothing, render } from '../../../ui/lit/lit.js';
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
};
const str_ = i18n.i18n.registerUIStrings('panels/timeline/components/ExportTraceOptions.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
export function getExportTraceSettings(settings = Common.Settings.Settings.instance()) {
    return {
        includeAnnotations: settings.createSetting('export-performance-trace-include-annotations', true, "Session" /* Common.Settings.SettingStorageType.SESSION */),
        includeResourceContent: settings.createSetting('export-performance-trace-include-resources', false, "Session" /* Common.Settings.SettingStorageType.SESSION */),
        includeSourceMaps: settings.createSetting('export-performance-trace-include-sourcemaps', false, "Session" /* Common.Settings.SettingStorageType.SESSION */),
        shouldCompress: settings.createSetting('export-performance-trace-should-compress', true, "Synced" /* Common.Settings.SettingStorageType.SYNCED */),
    };
}
export function getCurrentExportTraceConfig(settings = Common.Settings.Settings.instance()) {
    const { includeAnnotations, includeResourceContent, includeSourceMaps, shouldCompress } = getExportTraceSettings(settings);
    return {
        includeResourceContent: includeResourceContent.get(),
        includeSourceMaps: includeSourceMaps.get(),
        addModifications: includeAnnotations.get(),
        shouldCompress: shouldCompress.get(),
    };
}
const checkboxesWithInfoDialog = new Set(['resource-content', 'script-source-maps']);
function accessibleLabelForInfoCheckbox(checkboxId) {
    if (checkboxId === 'script-source-maps') {
        return i18nString(UIStrings.moreInfoWithDescription, { PH1: i18nString(UIStrings.sourceMapsContentPrivacyInfo) });
    }
    if (checkboxId === 'resource-content') {
        return i18nString(UIStrings.moreInfoWithDescription, { PH1: i18nString(UIStrings.resourceContentPrivacyInfo) });
    }
    return '';
}
export const DEFAULT_VIEW = (input, _output, target) => {
    const renderCheckbox = (checkboxId, title, checked, jslogContext, disabled = false) => {
        // clang-format off
        return html `
      <div class='export-trace-options-row'>
        <devtools-checkbox
          title=${title}
          aria-label=${title}
          .checked=${checked}
          ?disabled=${disabled}
          .jslogContext=${jslogContext}
          @change=${(event) => {
            const checkbox = event.currentTarget;
            input.onOptionChange(checkboxId, checkbox.checked);
        }}>
          ${title}
        </devtools-checkbox>
        ${checkboxesWithInfoDialog.has(checkboxId) ? html `
          <devtools-button
            aria-details=${`export-trace-tooltip-${checkboxId}`}
            .accessibleLabel=${accessibleLabelForInfoCheckbox(checkboxId)}
            class="pen-icon"
            .iconName=${'info'}
            .variant=${"icon" /* Buttons.Button.Variant.ICON */}
          ></devtools-button>
        ` : nothing}
      </div>
    `;
        // clang-format on
    };
    const renderInfoTooltip = (checkboxId) => {
        if (!checkboxesWithInfoDialog.has(checkboxId)) {
            return nothing;
        }
        const privacyInfo = checkboxId === 'resource-content' ? i18nString(UIStrings.resourceContentPrivacyInfo) :
            i18nString(UIStrings.sourceMapsContentPrivacyInfo);
        // clang-format off
        return html `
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
    render(html `
    <style>${exportTraceOptionsStyles}</style>
    <devtools-button-dialog
      class="export-trace-dialog"
      @click=${input.onButtonDialogClick}
      .data=${{
        openOnRender: false,
        jslogContext: 'timeline.export-trace-options',
        variant: "toolbar" /* Buttons.Button.Variant.TOOLBAR */,
        iconName: 'download',
        disabled: !input.buttonEnabled,
        iconTitle: i18nString(UIStrings.showExportTraceOptionsDialogTitle),
        horizontalAlignment: "auto" /* Dialogs.Dialog.DialogHorizontalAlignment.AUTO */,
        closeButton: false,
        dialogTitle: i18nString(UIStrings.exportTraceOptionsDialogTitle),
        state: input.dialogState,
        closeOnESC: true,
    }}>
      <div class='export-trace-options-content'>
        ${input.annotationsExist ? renderCheckbox('annotations', i18nString(UIStrings.includeAnnotations), input.includeAnnotations, 'timeline.export-trace-options.annotations-checkbox') : nothing}
        ${renderCheckbox('resource-content', i18nString(UIStrings.includeResourceContent), input.includeResourceContent, 'timeline.export-trace-options.resource-content-checkbox')}
        ${renderCheckbox('script-source-maps', i18nString(UIStrings.includeSourcemap), input.includeSourceMaps, 'timeline.export-trace-options.source-maps-checkbox', !input.includeResourceContent)}
        ${renderCheckbox('compress-with-gzip', i18nString(UIStrings.shouldCompress), input.shouldCompress, 'timeline.export-trace-options.should-compress-checkbox')}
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
        variant: "primary" /* Buttons.Button.Variant.PRIMARY */,
        title: i18nString(UIStrings.saveButtonTitle),
    }}
          >${i18nString(UIStrings.saveButtonTitle)}</devtools-button>
        </div>
        ${renderInfoTooltip('resource-content')}
        ${renderInfoTooltip('script-source-maps')}
      </div>
    </devtools-button-dialog>
  `, target);
    // clang-format on
};
export class ExportTraceOptions extends UI.Widget.Widget {
    #view;
    onExport;
    #buttonEnabled = false;
    #annotationsExist = false;
    #settings = getExportTraceSettings();
    #includeAnnotationsSetting = this.#settings.includeAnnotations;
    #includeResourceContentSetting = this.#settings.includeResourceContent;
    #includeSourceMapsSetting = this.#settings.includeSourceMaps;
    #shouldCompressSetting = this.#settings.shouldCompress;
    #dialogState = "collapsed" /* Dialogs.Dialog.DialogState.COLLAPSED */;
    #includeAnnotations = this.#includeAnnotationsSetting.get();
    #includeResourceContent = this.#includeResourceContentSetting.get();
    #includeSourceMaps = this.#includeSourceMapsSetting.get();
    #shouldCompress = this.#shouldCompressSetting.get();
    constructor(element, view = DEFAULT_VIEW) {
        super(element);
        this.#view = view;
    }
    wasShown() {
        super.wasShown();
        this.requestUpdate();
    }
    get buttonEnabled() {
        return this.#buttonEnabled;
    }
    set buttonEnabled(buttonEnabled) {
        if (this.#buttonEnabled === buttonEnabled) {
            return;
        }
        this.#buttonEnabled = buttonEnabled;
        this.requestUpdate();
    }
    get annotationsExist() {
        return this.#annotationsExist;
    }
    set annotationsExist(annotationsExist) {
        if (this.#annotationsExist === annotationsExist) {
            return;
        }
        this.#annotationsExist = annotationsExist;
        this.requestUpdate();
    }
    get state() {
        return {
            dialogState: this.#dialogState,
            includeAnnotations: this.#includeAnnotations,
            includeResourceContent: this.#includeResourceContent,
            includeSourceMaps: this.#includeSourceMaps,
            shouldCompress: this.#shouldCompress,
        };
    }
    #onOptionChange = (option, checked) => {
        this.#dialogState = "expanded" /* Dialogs.Dialog.DialogState.EXPANDED */;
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
        this.requestUpdate();
    };
    #onButtonDialogClick = () => {
        if (this.#dialogState === "expanded" /* Dialogs.Dialog.DialogState.EXPANDED */) {
            return;
        }
        this.#dialogState = "expanded" /* Dialogs.Dialog.DialogState.EXPANDED */;
        this.requestUpdate();
    };
    #onExportClick = () => {
        void this.#exportAndCollapse();
    };
    async #exportAndCollapse() {
        // Calls passed onExport function with current settings.
        await this.onExport?.({
            includeResourceContent: this.#includeResourceContent,
            includeSourceMaps: this.#includeSourceMaps,
            // Note: this also includes track configuration ...
            addModifications: this.#includeAnnotations,
            shouldCompress: this.#shouldCompress,
        });
        Host.userMetrics.actionTaken(Host.UserMetrics.Action.PerfPanelTraceExported);
        this.#dialogState = "collapsed" /* Dialogs.Dialog.DialogState.COLLAPSED */;
        this.requestUpdate();
    }
    performUpdate() {
        this.#view({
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
        }, undefined, this.contentElement);
    }
}
//# sourceMappingURL=ExportTraceOptions.js.map
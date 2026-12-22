// Copyright 2016 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import '../../ui/legacy/legacy.js';

import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as LighthouseModel from '../../models/lighthouse/lighthouse.js';
import * as Buttons from '../../ui/components/buttons/buttons.js';
import * as UI from '../../ui/legacy/legacy.js';
import {html, nothing, render} from '../../ui/lit/lit.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';

import {
  type AuditProgressChangedEvent,
  Events,
  LighthouseController,
  type PageAuditabilityChangedEvent,
  type PageWarningsChangedEvent,
} from './LighthouseController.js';
import lighthousePanelStyles from './lighthousePanel.css.js';
import {CancelledError, ProtocolService} from './LighthouseProtocolService.js';
import {LighthouseReportRenderer} from './LighthouseReportRenderer.js';
import {Item, renderReportSelector, ReportSelector, type ReportSelectorInput} from './LighthouseReportSelector.js';
import {
  getRuntimeSetting,
  getToolbarCheckboxInput,
  getToolbarDropdownInput,
  renderSettingsToolbar,
  StartView,
  TOOLBAR_CHECKBOX_SETTINGS,
  TOOLBAR_DROPDOWN_SETTINGS,
  type ToolbarCheckboxInput,
  type ToolbarDropdownInput,
} from './LighthouseStartView.js';
import {StatusView} from './LighthouseStatusView.js';
import {TimespanView} from './LighthouseTimespanView.js';

const {widget, widgetRef} = UI.Widget;

const UIStrings = {
  /**
   * @description Text that appears when a user drags and drops a file in the Lighthouse panel.
   */
  dropLighthouseJsonHere: 'Drop `Lighthouse` JSON here',
  /**
   * @description Tooltip text that appears when hovering over the add button in the Lighthouse panel.
   */
  performAnAudit: 'Perform an audit…',
  /**
   * @description Button text to clear all audit reports.
   */
  clearAll: 'Clear all',
  /**
   * @description Tooltip text that appears when hovering over the settings gear in the Lighthouse panel.
   */
  lighthouseSettings: '`Lighthouse` settings',
  /**
   * @description Status header in the Lighthouse panel.
   */
  printing: 'Printing',
  /**
   * @description Status text in the Lighthouse panel.
   */
  thePrintPopupWindowIsOpenPlease: 'The print popup window is open. Close it to continue.',
  /**
   * @description Status text in the Lighthouse panel when an audit is cancelling.
   */
  cancelling: 'Cancelling',
} as const;
const str_ = i18n.i18n.registerUIStrings('panels/lighthouse/LighthousePanel.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);

let lighthousePanelInstace: LighthousePanel;
type Nullable<T> = T|null;

export const enum ContentView {
  /**
   * The start view, with the settings pane above it if the user enabled it.
   */
  START = 'start',
  /**
   * The selected Lighthouse report.
   */
  REPORT = 'report',
}

export interface ViewInput {
  contentView: ContentView;
  inProgress: boolean;
  reports: ReportSelectorInput;
  report: LighthouseModel.ReporterTypes.ReportJSON|null;
  artifacts?: LighthouseModel.ReporterTypes.RunnerResultArtifacts;
  showSettingsPane: boolean;
  settingsCheckboxes: ToolbarCheckboxInput[];
  settingsDropdowns: ToolbarDropdownInput[];
  mode: string;
  startButtonEnabled: boolean;
  unauditableExplanation: string|null;
  warningText: string|null;
  onStart: () => void;
  onNewReport: () => void;
  onClearAll: () => void;
  onShowSettingsPaneChanged: (show: boolean) => void;
  onBeforePrint: () => void;
  onAfterPrint: () => void;
  onDrop: (dataTransfer: DataTransfer) => void;
}

export interface ViewOutput {
  focusReportUrl?: () => void;
}

export type View = (input: ViewInput, output: ViewOutput, target: HTMLElement) => void;

function onResultsKeyDown(event: KeyboardEvent): void {
  // The LHR's tool button is a toggle. When the user hits escape, the default behavior
  // is to close the tool drawer. We want to prevent this behavior and instead let the
  // LHR's tool button handle the event and close the tool's dropdown.
  const resultsContainer = event.currentTarget as HTMLElement;
  if (event.key === 'Escape' && resultsContainer.querySelector('.lh-tools__button.lh-active')) {
    event.handled = true;
  }
}

export const DEFAULT_VIEW: View = (input, output, target) => {
  const showStartView = input.contentView === ContentView.START;
  // clang-format off
  render(html`
    <style>${lighthousePanelStyles}</style>
    <devtools-drop-target
        .transferTypes=${[UI.DropTarget.Type.File]}
        message=${i18nString(UIStrings.dropLighthouseJsonHere)}
        @droptargetdrop=${(e: CustomEvent<DataTransfer>) => input.onDrop(e.detail)}>
      <div class="lighthouse-toolbar-container" role="toolbar" jslog=${VisualLogging.toolbar()}>
        <devtools-toolbar role="presentation">
          <devtools-button .title=${i18nString(UIStrings.performAnAudit)}
              .accessibleLabel=${i18nString(UIStrings.performAnAudit)} .iconName=${'plus'}
              .variant=${Buttons.Button.Variant.TOOLBAR} .disabled=${showStartView}
              .jslogContext=${'add'} @click=${input.onNewReport}></devtools-button>
          <div class="toolbar-divider"></div>
          ${renderReportSelector(input.reports)}
          <devtools-button .title=${i18nString(UIStrings.clearAll)}
              .accessibleLabel=${i18nString(UIStrings.clearAll)} .iconName=${'clear'}
              .variant=${Buttons.Button.Variant.TOOLBAR} .disabled=${input.reports.items.length === 0}
              .jslogContext=${'clear-all'} @click=${input.onClearAll}></devtools-button>
        </devtools-toolbar>
        <devtools-toolbar role="presentation" ?hidden=${!showStartView}>
          <div class="toolbar-divider"></div>
          <devtools-button .title=${i18nString(UIStrings.lighthouseSettings)}
              .accessibleLabel=${i18nString(UIStrings.lighthouseSettings)} .iconName=${'gear'}
              .toggledIconName=${'gear-filled'} .toggleType=${Buttons.Button.ToggleType.PRIMARY}
              .toggleOnClick=${false} .toggled=${input.showSettingsPane} .variant=${Buttons.Button.Variant.ICON_TOGGLE}
              jslog=${VisualLogging.toggle('lighthouse-show-settings-toolbar').track({click: true})}
              @click=${() => input.onShowSettingsPaneChanged(!input.showSettingsPane)}></devtools-button>
        </devtools-toolbar>
      </div>
      <div class="hbox lighthouse-settings-pane" ?hidden=${!showStartView || !input.showSettingsPane}>
        ${renderSettingsToolbar(input.settingsCheckboxes, input.settingsDropdowns)}
      </div>
      <div class="lighthouse-results-container vbox" @keydown=${onResultsKeyDown}>
        ${!showStartView && input.report ? html`<devtools-widget
          ${widget(LighthouseReportRenderer, {
            report: input.report,
            artifacts: input.artifacts,
            beforePrint: input.onBeforePrint,
            afterPrint: input.onAfterPrint,
          })}
          ${widgetRef(LighthouseReportRenderer, renderer => {
            output.focusReportUrl = () => {
              void renderer.updateComplete.then(() => {
                if (renderer.isShowing() && renderer.element.isConnected) {
                  renderer.focusReportUrl();
                }
              });
            };
          })}
        ></devtools-widget>` : nothing}
      </div>
      ${showStartView ? html`<div class="vbox flex-auto">
        <devtools-widget
          autofocus
          ${widget(StartView, {
            mode: input.mode,
            startButtonEnabled: input.startButtonEnabled,
            unauditableExplanation: input.unauditableExplanation,
            warningText: input.warningText,
            onStart: input.onStart,
          })}
        ></devtools-widget>
      </div>` : nothing}
    </devtools-drop-target>
  `, target, {container: {classes: input.inProgress ? ['in-progress'] : []}});
  // clang-format on
};

export class LighthousePanel extends UI.Panel.Panel {
  private readonly controller: LighthouseController;
  private readonly statusView: StatusView;
  private readonly timespanView: TimespanView;
  // Accessed in e2e tests (test/e2e/helpers/lighthouse-helpers.ts).
  private readonly reportSelector: ReportSelector;
  readonly #view: View;
  readonly #showSettingsPaneSetting: Common.Settings.Setting<boolean>;
  readonly #targetManager: SDK.TargetManager.TargetManager;
  #contentView = ContentView.START;
  #inProgress = false;
  #activeReport: LighthouseModel.ReporterTypes.ReportJSON|null = null;
  #activeArtifacts?: LighthouseModel.ReporterTypes.RunnerResultArtifacts;
  #focusReportUrlWhenShown = false;
  #warningText: Nullable<string> = null;
  #unauditableExplanation: Nullable<string> = null;

  constructor(controller: LighthouseController, view: View = DEFAULT_VIEW) {
    super('lighthouse');

    this.#view = view;
    this.controller = controller;
    this.#targetManager = SDK.TargetManager.TargetManager.instance();
    this.timespanView = new TimespanView(this);
    this.statusView = new StatusView(this);
    this.reportSelector = new ReportSelector(() => this.renderStartView());
    this.#showSettingsPaneSetting = Common.Settings.Settings.instance().createSetting(
        'lighthouse-show-settings-toolbar', false, Common.Settings.SettingStorageType.SYNCED);

    this.controller.addEventListener(Events.AuditProgressChanged, this.refreshStatusUI.bind(this));
    this.#targetManager.addModelListener(SDK.ResourceTreeModel.ResourceTreeModel,
                                         SDK.ResourceTreeModel.Events.PrimaryPageChanged, this.#onPrimaryPageChanged,
                                         this);

    UI.Context.Context.instance().setFlavor(LighthouseModel.ReporterTypes.ActiveLighthouseReport, null);
  }

  static instance(opts?: {
    forceNew: boolean,
    protocolService: ProtocolService,
    controller: LighthouseController,
    view?: View,
  }): LighthousePanel {
    if (!lighthousePanelInstace || opts?.forceNew) {
      if (lighthousePanelInstace) {
        lighthousePanelInstace.#dispose();
      }
      const protocolService = opts?.protocolService ?? new ProtocolService();
      const controller = opts?.controller ?? new LighthouseController(protocolService);

      lighthousePanelInstace = new LighthousePanel(controller, opts?.view);
    }

    return lighthousePanelInstace;
  }

  /**
   * Used downstream in Lighthouse's CI (pptr-run-devtools.js, see
   * https://github.com/GoogleChrome/lighthouse/blob/main/.github/workflows/devtools.yml)
   * to pass a custom Lighthouse config to the worker. Must not be deleted.
   */
  setConfigForTesting(config: object): void {
    this.controller.setConfigForTesting(config);
  }

  #dispose(): void {
    this.#targetManager.removeModelListener(SDK.ResourceTreeModel.ResourceTreeModel,
                                            SDK.ResourceTreeModel.Events.PrimaryPageChanged, this.#onPrimaryPageChanged,
                                            this);
  }

  #onPrimaryPageChanged(
      event: Common.EventTarget
          .EventTargetEvent<SDK.ResourceTreeModel.EventTypes[SDK.ResourceTreeModel.Events.PrimaryPageChanged]>): void {
    const frame = event.data.frame;
    if (frame.resourceTreeModel().target() !== this.#targetManager.primaryPageTarget()) {
      return;
    }
    if (this.controller.getCurrentRun()) {
      return;
    }
    const activeReport = UI.Context.Context.instance().flavor(LighthouseModel.ReporterTypes.ActiveLighthouseReport);
    if (!activeReport || activeReport.report.isImported) {
      return;
    }
    const verifiedOrigin =
        LighthouseModel.ReportOriginTracker.ReportOriginTracker.instance().getVerifiedOrigin(activeReport.report);
    const urlOrigin = frame.url ? SDK.SecurityOrigin.SecurityOrigin.create(frame.url) : null;
    const newOrigin = urlOrigin?.isFile() ? urlOrigin : frame.securityOrigin();
    if (!verifiedOrigin || verifiedOrigin.isOpaque() || newOrigin.isOpaque() ||
        !verifiedOrigin.isSameOriginWith(newOrigin)) {
      UI.Context.Context.instance().setFlavor(LighthouseModel.ReporterTypes.ActiveLighthouseReport, null);
    }
  }

  static getEvents(): typeof Events {
    return Events;
  }

  override wasShown(): void {
    super.wasShown();
    this.controller.addEventListener(Events.PageAuditabilityChanged, this.refreshStartAuditUI, this);
    this.controller.addEventListener(Events.PageWarningsChanged, this.refreshWarningsUI, this);
    this.#showSettingsPaneSetting.addChangeListener(this.requestUpdate, this);
    for (const settingName of TOOLBAR_DROPDOWN_SETTINGS) {
      getRuntimeSetting(settingName).setting.addChangeListener(this.requestUpdate, this);
    }
    this.requestUpdate();
    if (this.#contentView === ContentView.START) {
      this.controller.recomputePageAuditability();
    }
  }

  override willHide(): void {
    super.willHide();
    this.controller.removeEventListener(Events.PageAuditabilityChanged, this.refreshStartAuditUI, this);
    this.controller.removeEventListener(Events.PageWarningsChanged, this.refreshWarningsUI, this);
    this.#showSettingsPaneSetting.removeChangeListener(this.requestUpdate, this);
    for (const settingName of TOOLBAR_DROPDOWN_SETTINGS) {
      getRuntimeSetting(settingName).setting.removeChangeListener(this.requestUpdate, this);
    }
  }

  override performUpdate(): void {
    const selectedItem = this.reportSelector.selectedItem();
    const input: ViewInput = {
      contentView: this.#contentView,
      inProgress: this.#inProgress,
      reports: {
        items: this.reportSelector.items().map(item => ({id: item.id, label: item.label})),
        selectedId: selectedItem ? selectedItem.id : null,
        onSelect: this.#onReportSelected,
      },
      report: this.#activeReport,
      artifacts: this.#activeArtifacts,
      showSettingsPane: this.#showSettingsPaneSetting.get(),
      settingsCheckboxes: TOOLBAR_CHECKBOX_SETTINGS.map(getToolbarCheckboxInput),
      settingsDropdowns: TOOLBAR_DROPDOWN_SETTINGS.map(getToolbarDropdownInput),
      mode: this.controller.getFlags().mode,
      startButtonEnabled: !this.#unauditableExplanation,
      unauditableExplanation: this.#unauditableExplanation,
      warningText: this.#warningText,
      onStart: this.#onStart,
      onNewReport: this.#onNewReport,
      onClearAll: this.#onClearAll,
      onShowSettingsPaneChanged: this.#onShowSettingsPaneChanged,
      onBeforePrint: this.#onBeforePrint,
      onAfterPrint: this.#onAfterPrint,
      onDrop: this.#onDrop,
    };
    const output: ViewOutput = {};
    this.#view(input, output, this.contentElement);
    if (this.#focusReportUrlWhenShown && this.#contentView === ContentView.REPORT && this.#activeReport &&
        this.isShowing()) {
      this.#focusReportUrlWhenShown = false;
      output.focusReportUrl?.();
    }
  }

  #onStart = (): void => {
    if (this.controller.getFlags().mode === 'timespan') {
      void this.handleTimespanStart();
    } else {
      void this.handleCompleteRun();
    }
  };

  #onNewReport = (): void => {
    this.renderStartView();
  };

  #onClearAll = (): void => {
    this.clearAll();
  };

  #onReportSelected = (id: number|null): void => {
    this.reportSelector.select(id);
  };

  #onShowSettingsPaneChanged = (show: boolean): void => {
    this.#showSettingsPaneSetting.set(show);
  };

  #onDrop = (dataTransfer: DataTransfer): void => {
    this.handleDrop(dataTransfer);
  };

  async handleTimespanStart(): Promise<void> {
    try {
      this.timespanView.show(this.#dialogRenderElement());
      await this.controller.startLighthouse();
      this.timespanView.ready();
    } catch (err) {
      this.handleError(err);
    }
  }

  async handleTimespanEnd(): Promise<void> {
    try {
      this.timespanView.hide();
      this.renderStatusView();
      const {lhr, artifacts} = await this.controller.collectLighthouseResults();
      this.buildReportUI(lhr, artifacts);
    } catch (err) {
      this.handleError(err);
    }
  }

  async handleCompleteRun(overrides?: LighthouseModel.RunTypes.RunOverrides):
      Promise<LighthouseModel.RunTypes.RunResult> {
    try {
      await this.controller.startLighthouse(overrides);
      this.renderStatusView();
      const {lhr, artifacts} = await this.controller.collectLighthouseResults();
      this.buildReportUI(lhr, artifacts);
      return {status: 'completed', report: lhr};
    } catch (err) {
      this.handleError(err);
      UI.Context.Context.instance().setFlavor(LighthouseModel.ReporterTypes.ActiveLighthouseReport, null);
      return err instanceof CancelledError ? {status: 'cancelled'} : {status: 'failed'};
    }
  }

  async handleRunCancel(): Promise<void> {
    this.statusView.updateStatus(i18nString(UIStrings.cancelling));
    this.timespanView.hide();
    await this.controller.cancelLighthouse();
    this.renderStartView();
  }

  private handleError(err: unknown): void {
    if (err instanceof CancelledError) {
      // If the error was an explicit choice to cancel, we don't want to render
      // the bug report view.
      return;
    }

    if (err instanceof Error) {
      this.statusView.renderBugReport(err);
    }
  }

  private refreshWarningsUI(evt: Common.EventTarget.EventTargetEvent<PageWarningsChangedEvent>): void {
    // PageWarningsChanged fires multiple times during an audit, which we want to ignore.
    if (this.controller.getCurrentRun()) {
      return;
    }

    this.#warningText = evt.data.warning;
    this.requestUpdate();
  }

  private refreshStartAuditUI(evt: Common.EventTarget.EventTargetEvent<PageAuditabilityChangedEvent>): void {
    // PageAuditabilityChanged fires multiple times during an audit, which we want to ignore.
    if (this.controller.getCurrentRun()) {
      return;
    }

    this.#unauditableExplanation = evt.data.helpText;
    this.requestUpdate();
  }

  private refreshStatusUI(evt: Common.EventTarget.EventTargetEvent<AuditProgressChangedEvent>): void {
    this.statusView.updateStatus(evt.data.message);
  }

  private clearAll(): void {
    this.#activeReport = null;
    this.#activeArtifacts = undefined;
    this.reportSelector.clearAll();
    this.renderStartView();
  }

  private renderStartView(): void {
    this.#contentView = ContentView.START;
    this.#inProgress = false;
    this.#focusReportUrlWhenShown = false;
    this.statusView.hide();

    this.reportSelector.selectNewReport();
    UI.Context.Context.instance().setFlavor(LighthouseModel.ReporterTypes.ActiveLighthouseReport, null);
    this.requestUpdate();

    // The page auditability is recomputed whenever the start view becomes
    // visible again or after cancelling an in-progress run.
    if (this.isShowing()) {
      this.controller.recomputePageAuditability();
      if (!this.#unauditableExplanation) {
        void this.#focusStartView();
      }
    }
  }

  /**
   * Returns the element that the status and timespan dialogs are shown for.
   * Dialogs are rendered into the document of this element, not into it.
   */
  #dialogRenderElement(): HTMLElement {
    return this.contentElement.ownerDocument.body;
  }

  async #focusStartView(): Promise<void> {
    await this.updateComplete;
    const defaultFocused = this.getDefaultFocusedElement();
    if (defaultFocused) {
      await UI.Widget.Widget.get(defaultFocused)?.updateComplete;
    }
    if (this.#contentView !== ContentView.START || this.#inProgress || this.#unauditableExplanation ||
        !this.isShowing()) {
      return;
    }
    this.focus();
  }

  private renderStatusView(): void {
    const currentRun = this.controller.getCurrentRun();
    this.#inProgress = true;
    this.requestUpdate();
    this.statusView.setInspectedURL(currentRun?.inspectedURL);
    this.statusView.setAIControlled(Boolean(currentRun?.isAIControlled));
    this.statusView.show(this.#dialogRenderElement());
  }

  #onBeforePrint = (): void => {
    this.statusView.show(this.#dialogRenderElement());
    this.statusView.toggleCancelButton(false);
    this.statusView.renderText(i18nString(UIStrings.printing), i18nString(UIStrings.thePrintPopupWindowIsOpenPlease));
  };

  #onAfterPrint = (): void => {
    this.statusView.hide();
    this.statusView.toggleCancelButton(true);
  };

  private renderReport(lighthouseResult: LighthouseModel.ReporterTypes.ReportJSON,
                       artifacts?: LighthouseModel.ReporterTypes.RunnerResultArtifacts): void {
    this.#contentView = ContentView.REPORT;
    this.#inProgress = false;
    this.statusView.hide();

    UI.Context.Context.instance().setFlavor(LighthouseModel.ReporterTypes.ActiveLighthouseReport,
                                            new LighthouseModel.ReporterTypes.ActiveLighthouseReport(lighthouseResult));

    this.#activeReport = lighthouseResult;
    this.#activeArtifacts = artifacts;
    this.requestUpdate();
  }

  private buildReportUI(lighthouseResult: LighthouseModel.ReporterTypes.ReportJSON,
                        artifacts?: LighthouseModel.ReporterTypes.RunnerResultArtifacts): void {
    if (lighthouseResult === null) {
      return;
    }

    const optionElement = new Item(lighthouseResult, () => {
      this.renderReport(lighthouseResult, artifacts);
    }, this.renderStartView.bind(this));
    // prepend() synchronously selects optionElement, which calls renderReport().
    this.#focusReportUrlWhenShown = true;
    this.reportSelector.prepend(optionElement);
  }

  private handleDrop(dataTransfer: DataTransfer): void {
    const items = dataTransfer.items;
    if (!items.length) {
      return;
    }
    const item = items[0];
    if (item.kind === 'file') {
      const file = items[0].getAsFile();
      if (!file) {
        return;
      }

      const reader = new FileReader();
      reader.onload = () => this.loadedFromFile(reader.result as string);
      reader.readAsText(file);
    }
  }

  private loadedFromFile(report: string): void {
    const data = JSON.parse(report) as LighthouseModel.ReporterTypes.ReportJSON;
    if (!data.lighthouseVersion) {
      return;
    }
    data.isImported = true;
    this.buildReportUI(data);
  }

  override elementsToRestoreScrollPositionsFor(): Element[] {
    const els = super.elementsToRestoreScrollPositionsFor();
    const lhContainerEl = this.#contentView === ContentView.REPORT ?
        this.contentElement.querySelector('.lighthouse-results-container .lh-container') :
        null;
    if (lhContainerEl) {
      els.push(lhContainerEl);
    }
    return els;
  }

  selectReport(report: LighthouseModel.ReporterTypes.ReportJSON): void {
    this.reportSelector.selectReport(report);
  }

  static async executeLighthouseRecording(
      overrides?: LighthouseModel.RunTypes.RunOverrides,
      options?: {signal?: AbortSignal},
      ): Promise<LighthouseModel.RunTypes.RunResult> {
    if (options?.signal?.aborted) {
      return {status: 'cancelled'};
    }
    const panel = LighthousePanel.instance();
    await UI.ViewManager.ViewManager.instance().showView('lighthouse');
    if (options?.signal?.aborted) {
      return {status: 'cancelled'};
    }

    const onAbort = (): void => {
      void panel.handleRunCancel();
    };
    options?.signal?.addEventListener('abort', onAbort, {once: true});
    try {
      return await panel.handleCompleteRun(overrides);
    } finally {
      options?.signal?.removeEventListener('abort', onAbort);
    }
  }
}

export class ReportRevealer implements Common.Revealer.Revealer<LighthouseModel.ReporterTypes.ActiveLighthouseReport> {
  async reveal(report: LighthouseModel.ReporterTypes.ActiveLighthouseReport): Promise<void> {
    await UI.ViewManager.ViewManager.instance().showView('lighthouse');
    LighthousePanel.instance().selectReport(report.report);
  }
}

// Copyright 2016 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
/* eslint-disable @devtools/no-imperative-dom-api */

import '../../ui/legacy/legacy.js';

import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as LighthouseModel from '../../models/lighthouse/lighthouse.js';
import * as Buttons from '../../ui/components/buttons/buttons.js';
import * as UI from '../../ui/legacy/legacy.js';
import {html, render} from '../../ui/lit/lit.js';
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

function renderToolbarAndSettings(
    input: {
      showStartView: boolean,
      reports: ReportSelectorInput,
      showSettingsPane: boolean,
      settingsCheckboxes: ToolbarCheckboxInput[],
      settingsDropdowns: ToolbarDropdownInput[],
      onNewReport: () => void,
      onClearAll: () => void,
      onShowSettingsPaneChanged: (show: boolean) => void,
    },
    _output: undefined,
    target: HTMLElement,
    ): void {
  // clang-format off
  render(html`
    <div class="lighthouse-toolbar-container" role="toolbar" jslog=${VisualLogging.toolbar()}>
      <devtools-toolbar role="presentation">
        <devtools-button .title=${i18nString(UIStrings.performAnAudit)}
            .accessibleLabel=${i18nString(UIStrings.performAnAudit)} .iconName=${'plus'}
            .variant=${Buttons.Button.Variant.TOOLBAR} .disabled=${input.showStartView}
            .jslogContext=${'add'} @click=${input.onNewReport}></devtools-button>
        <div class="toolbar-divider"></div>
        ${renderReportSelector(input.reports)}
        <devtools-button .title=${i18nString(UIStrings.clearAll)}
            .accessibleLabel=${i18nString(UIStrings.clearAll)} .iconName=${'clear'}
            .variant=${Buttons.Button.Variant.TOOLBAR} .disabled=${input.reports.items.length === 0}
            .jslogContext=${'clear-all'} @click=${input.onClearAll}></devtools-button>
      </devtools-toolbar>
      <devtools-toolbar role="presentation" ?hidden=${!input.showStartView}>
        <div class="toolbar-divider"></div>
        <devtools-button .title=${i18nString(UIStrings.lighthouseSettings)}
            .accessibleLabel=${i18nString(UIStrings.lighthouseSettings)} .iconName=${'gear'}
            .toggledIconName=${'gear-filled'} .toggleType=${Buttons.Button.ToggleType.PRIMARY}
            .toggleOnClick=${false} .toggled=${input.showSettingsPane} .variant=${Buttons.Button.Variant.ICON_TOGGLE}
            jslog=${VisualLogging.toggle('lighthouse-show-settings-toolbar').track({click: true})}
            @click=${() => input.onShowSettingsPaneChanged(!input.showSettingsPane)}></devtools-button>
      </devtools-toolbar>
    </div>
    <div class="hbox lighthouse-settings-pane" ?hidden=${!input.showStartView || !input.showSettingsPane}>
      ${renderSettingsToolbar(input.settingsCheckboxes, input.settingsDropdowns)}
    </div>`, target);
  // clang-format on
}

export class LighthousePanel extends UI.Panel.Panel {
  private readonly controller: LighthouseController;
  private readonly startView: StartView;
  private readonly statusView: StatusView;
  private readonly timespanView: TimespanView;
  private warningText: Nullable<string>;
  private unauditableExplanation: Nullable<string>;
  private readonly cachedRenderedReports: Map<LighthouseModel.ReporterTypes.ReportJSON, LighthouseReportRenderer>;
  private readonly auditResultsElement: HTMLElement;
  private readonly reportSelector: ReportSelector;
  readonly #headerContainer: HTMLElement;
  readonly #showSettingsPaneSetting: Common.Settings.Setting<boolean>;
  readonly #onHeaderSettingChanged = (): void => {
    this.requestUpdate();
  };
  #showingStartView = true;
  readonly #targetManager: SDK.TargetManager.TargetManager;

  private constructor(
      controller: LighthouseController,
  ) {
    super('lighthouse');
    this.registerRequiredCSS(lighthousePanelStyles);

    this.controller = controller;
    this.#targetManager = SDK.TargetManager.TargetManager.instance();
    this.startView = new StartView();
    this.startView.onStart = () => {
      if (this.controller.getFlags().mode === 'timespan') {
        void this.handleTimespanStart();
      } else {
        void this.handleCompleteRun();
      }
    };
    this.timespanView = new TimespanView(this);
    this.statusView = new StatusView(this);

    this.warningText = null;
    this.unauditableExplanation = null;
    this.cachedRenderedReports = new Map();

    new UI.DropTarget.DropTarget(
        this.contentElement, [UI.DropTarget.Type.File], i18nString(UIStrings.dropLighthouseJsonHere),
        this.handleDrop.bind(this));

    this.controller.addEventListener(Events.PageAuditabilityChanged, this.refreshStartAuditUI.bind(this));
    this.controller.addEventListener(Events.PageWarningsChanged, this.refreshWarningsUI.bind(this));
    this.controller.addEventListener(Events.AuditProgressChanged, this.refreshStatusUI.bind(this));
    this.#targetManager.addModelListener(SDK.ResourceTreeModel.ResourceTreeModel,
                                         SDK.ResourceTreeModel.Events.PrimaryPageChanged, this.#onPrimaryPageChanged,
                                         this);

    this.reportSelector = new ReportSelector(() => this.renderStartView());
    this.#showSettingsPaneSetting = Common.Settings.Settings.instance().createSetting(
        'lighthouse-show-settings-toolbar', false, Common.Settings.SettingStorageType.SYNCED);
    this.#headerContainer = this.contentElement.createChild('div');
    this.#headerContainer.style.display = 'contents';
    this.auditResultsElement = this.contentElement.createChild('div', 'lighthouse-results-container vbox');
    this.auditResultsElement.addEventListener('keydown', this.onKeyDown.bind(this));
    this.renderStartView();

    UI.Context.Context.instance().setFlavor(LighthouseModel.ReporterTypes.ActiveLighthouseReport, null);
  }

  override wasShown(): void {
    super.wasShown();
    this.#showSettingsPaneSetting.addChangeListener(this.#onHeaderSettingChanged);
    for (const settingName of TOOLBAR_DROPDOWN_SETTINGS) {
      getRuntimeSetting(settingName).setting.addChangeListener(this.#onHeaderSettingChanged);
    }
    this.requestUpdate();
    if (this.#showingStartView) {
      this.controller.recomputePageAuditability();
    }
  }

  override willHide(): void {
    this.#showSettingsPaneSetting.removeChangeListener(this.#onHeaderSettingChanged);
    for (const settingName of TOOLBAR_DROPDOWN_SETTINGS) {
      getRuntimeSetting(settingName).setting.removeChangeListener(this.#onHeaderSettingChanged);
    }
    super.willHide();
  }

  static instance(opts?: {forceNew: boolean, protocolService: ProtocolService, controller: LighthouseController}):
      LighthousePanel {
    if (!lighthousePanelInstace || opts?.forceNew) {
      if (lighthousePanelInstace) {
        lighthousePanelInstace.#dispose();
      }
      const protocolService = opts?.protocolService ?? new ProtocolService();
      const controller = opts?.controller ?? new LighthouseController(protocolService);

      lighthousePanelInstace = new LighthousePanel(controller);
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

  async handleTimespanStart(): Promise<void> {
    try {
      this.timespanView.show(this.contentElement);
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

    this.warningText = evt.data.warning;
    this.startView.warningText = evt.data.warning;
  }

  private refreshStartAuditUI(evt: Common.EventTarget.EventTargetEvent<PageAuditabilityChangedEvent>): void {
    // PageAuditabilityChanged fires multiple times during an audit, which we want to ignore.
    if (this.controller.getCurrentRun()) {
      return;
    }

    this.startView.mode = this.controller.getFlags().mode;
    this.unauditableExplanation = evt.data.helpText;
    this.startView.unauditableExplanation = evt.data.helpText;
    this.startView.startButtonEnabled = !evt.data.helpText;
  }

  private refreshStatusUI(evt: Common.EventTarget.EventTargetEvent<AuditProgressChangedEvent>): void {
    this.statusView.updateStatus(evt.data.message);
  }

  private clearAll(): void {
    this.reportSelector.clearAll();
    this.renderStartView();
  }

  override performUpdate(): void {
    const selectedItem = this.reportSelector.selectedItem();
    renderToolbarAndSettings({
      showStartView: this.#showingStartView,
      reports: {
        items: this.reportSelector.items().map(item => ({id: item.id, label: item.label})),
        selectedId: selectedItem ? selectedItem.id : null,
        onSelect: id => {
          this.reportSelector.select(id);
        },
      },
      showSettingsPane: this.#showSettingsPaneSetting.get(),
      settingsCheckboxes: TOOLBAR_CHECKBOX_SETTINGS.map(getToolbarCheckboxInput),
      settingsDropdowns: TOOLBAR_DROPDOWN_SETTINGS.map(getToolbarDropdownInput),
      onNewReport: () => this.renderStartView(),
      onClearAll: () => this.clearAll(),
      onShowSettingsPaneChanged: show => this.#showSettingsPaneSetting.set(show),
    },
                             undefined, this.#headerContainer);
  }

  private renderStartView(): void {
    for (const reportWidget of this.cachedRenderedReports.values()) {
      reportWidget.detach();
    }
    this.auditResultsElement.removeChildren();
    this.statusView.hide();

    this.reportSelector.selectNewReport();
    UI.Context.Context.instance().setFlavor(LighthouseModel.ReporterTypes.ActiveLighthouseReport, null);
    this.contentElement.classList.toggle('in-progress', false);

    this.#showingStartView = true;
    this.startView.mode = this.controller.getFlags().mode;
    this.startView.show(this.contentElement);
    this.controller.recomputePageAuditability();
    this.requestUpdate();
    this.startView.unauditableExplanation = this.unauditableExplanation;
    this.startView.startButtonEnabled = !this.unauditableExplanation;
    if (!this.unauditableExplanation) {
      void this.startView.updateComplete.then(() => this.startView.focus());
    }
    this.startView.warningText = this.warningText;
    this.setDefaultFocusedElement(this.startView.element);
  }

  private renderStatusView(): void {
    const currentRun = this.controller.getCurrentRun();
    this.contentElement.classList.toggle('in-progress', true);
    this.statusView.setInspectedURL(currentRun?.inspectedURL);
    this.statusView.setAIControlled(Boolean(currentRun?.isAIControlled));
    this.statusView.show(this.contentElement);
  }

  private beforePrint(): void {
    this.statusView.show(this.contentElement);
    this.statusView.toggleCancelButton(false);
    this.statusView.renderText(i18nString(UIStrings.printing), i18nString(UIStrings.thePrintPopupWindowIsOpenPlease));
  }

  private afterPrint(): void {
    this.statusView.hide();
    this.statusView.toggleCancelButton(true);
  }

  private renderReport(lighthouseResult: LighthouseModel.ReporterTypes.ReportJSON,
                       artifacts?: LighthouseModel.ReporterTypes.RunnerResultArtifacts): void {
    this.#showingStartView = false;
    this.contentElement.classList.toggle('in-progress', false);
    this.startView.hideWidget();
    this.statusView.hide();
    for (const reportWidget of this.cachedRenderedReports.values()) {
      reportWidget.detach();
    }
    this.auditResultsElement.removeChildren();
    this.requestUpdate();

    UI.Context.Context.instance().setFlavor(LighthouseModel.ReporterTypes.ActiveLighthouseReport,
                                            new LighthouseModel.ReporterTypes.ActiveLighthouseReport(lighthouseResult));

    let reportWidget = this.cachedRenderedReports.get(lighthouseResult);
    if (!reportWidget) {
      reportWidget = new LighthouseReportRenderer();
      reportWidget.report = lighthouseResult;
      reportWidget.artifacts = artifacts;
      reportWidget.beforePrint = this.beforePrint.bind(this);
      reportWidget.afterPrint = this.afterPrint.bind(this);
      this.cachedRenderedReports.set(lighthouseResult, reportWidget);
    }
    reportWidget.show(this.auditResultsElement);
  }

  private buildReportUI(
      lighthouseResult: LighthouseModel.ReporterTypes.ReportJSON,
      artifacts?: LighthouseModel.ReporterTypes.RunnerResultArtifacts): void {
    if (lighthouseResult === null) {
      return;
    }

    const optionElement = new Item(lighthouseResult, () => {
      this.renderReport(lighthouseResult, artifacts);
    }, this.renderStartView.bind(this));
    // prepend() synchronously selects optionElement, which calls renderReport().
    this.reportSelector.prepend(optionElement);
    const reportWidget = this.cachedRenderedReports.get(lighthouseResult);
    void reportWidget?.updateComplete.then(() => {
      (this.auditResultsElement.querySelector('.lh-topbar__url') as HTMLElement | null)?.focus();
    });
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
    const lhContainerEl = this.auditResultsElement.querySelector('.lh-container');
    if (lhContainerEl) {
      els.push(lhContainerEl);
    }
    return els;
  }

  private onKeyDown(event: KeyboardEvent): void {
    // The LHR's tool button is a toggle. When the user hits escape, the default behavior
    // is to close the tool drawer. We want to prevent this behavior and instead let the
    // LHR's tool button handle the event and close the tool's dropdown.
    if (event.key === 'Escape' && this.auditResultsElement.querySelector('.lh-tools__button.lh-active')) {
      event.handled = true;
    }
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

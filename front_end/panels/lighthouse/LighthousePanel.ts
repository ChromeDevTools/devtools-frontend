// Copyright 2016 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
/* eslint-disable @devtools/no-imperative-dom-api */

import '../../ui/legacy/legacy.js';

import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as LighthouseModel from '../../models/lighthouse/lighthouse.js';
import * as UI from '../../ui/legacy/legacy.js';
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
import {Item, ReportSelector} from './LighthouseReportSelector.js';
import {StartView} from './LighthouseStartView.js';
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

export class ActiveLighthouseReport {
  constructor(public report: LighthouseModel.ReporterTypes.ReportJSON) {
  }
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
  private clearButton!: UI.Toolbar.ToolbarButton;
  private newButton!: UI.Toolbar.ToolbarButton;
  private reportSelector!: ReportSelector;
  private settingsPane!: UI.Widget.Widget;
  private rightToolbar!: UI.Toolbar.Toolbar;
  private showSettingsPaneSetting!: Common.Settings.Setting<boolean>;
  readonly #targetManager: SDK.TargetManager.TargetManager;

  private constructor(
      controller: LighthouseController,
  ) {
    super('lighthouse');
    this.registerRequiredCSS(lighthousePanelStyles);

    this.controller = controller;
    this.#targetManager = SDK.TargetManager.TargetManager.instance();
    this.startView = new StartView(this.controller, this);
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

    this.renderToolbar();
    this.auditResultsElement = this.contentElement.createChild('div', 'lighthouse-results-container');
    this.auditResultsElement.addEventListener('keydown', this.onKeyDown.bind(this));
    this.renderStartView();

    this.controller.recomputePageAuditability();
    UI.Context.Context.instance().setFlavor(ActiveLighthouseReport, null);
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
    const activeReport = UI.Context.Context.instance().flavor(ActiveLighthouseReport);
    if (!activeReport || activeReport.report.isImported) {
      return;
    }
    const verifiedOrigin =
        LighthouseModel.ReportOriginTracker.ReportOriginTracker.instance().getVerifiedOrigin(activeReport.report);
    const urlOrigin = frame.url ? SDK.SecurityOrigin.SecurityOrigin.create(frame.url) : null;
    const newOrigin = urlOrigin?.isFile() ? urlOrigin : frame.securityOrigin();
    if (!verifiedOrigin || verifiedOrigin.isOpaque() || newOrigin.isOpaque() ||
        !verifiedOrigin.isSameOriginWith(newOrigin)) {
      UI.Context.Context.instance().setFlavor(ActiveLighthouseReport, null);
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
      UI.Context.Context.instance().setFlavor(ActiveLighthouseReport, null);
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
    this.startView.setWarningText(evt.data.warning);
  }

  private refreshStartAuditUI(evt: Common.EventTarget.EventTargetEvent<PageAuditabilityChangedEvent>): void {
    // PageAuditabilityChanged fires multiple times during an audit, which we want to ignore.
    if (this.controller.getCurrentRun()) {
      return;
    }

    this.startView.refresh();

    this.unauditableExplanation = evt.data.helpText;
    this.startView.setUnauditableExplanation(evt.data.helpText);
    this.startView.setStartButtonEnabled(!evt.data.helpText);
  }

  private refreshStatusUI(evt: Common.EventTarget.EventTargetEvent<AuditProgressChangedEvent>): void {
    this.statusView.updateStatus(evt.data.message);
  }

  private refreshToolbarUI(): void {
    this.clearButton.setEnabled(this.reportSelector.hasItems());
  }

  private clearAll(): void {
    this.reportSelector.clearAll();
    this.renderStartView();
    this.refreshToolbarUI();
  }

  private renderToolbar(): void {
    const lighthouseToolbarContainer = this.element.createChild('div', 'lighthouse-toolbar-container');
    lighthouseToolbarContainer.setAttribute('jslog', `${VisualLogging.toolbar()}`);
    lighthouseToolbarContainer.role = 'toolbar';

    const toolbar = lighthouseToolbarContainer.createChild('devtools-toolbar');
    toolbar.role = 'presentation';

    this.newButton = new UI.Toolbar.ToolbarButton(i18nString(UIStrings.performAnAudit), 'plus');
    toolbar.appendToolbarItem(this.newButton);
    this.newButton.addEventListener(UI.Toolbar.ToolbarButton.Events.CLICK, this.renderStartView.bind(this));

    toolbar.appendSeparator();

    this.reportSelector = new ReportSelector(() => this.renderStartView());
    toolbar.appendToolbarItem(this.reportSelector.comboBox());

    this.clearButton = new UI.Toolbar.ToolbarButton(i18nString(UIStrings.clearAll), 'clear');
    toolbar.appendToolbarItem(this.clearButton);
    this.clearButton.addEventListener(UI.Toolbar.ToolbarButton.Events.CLICK, this.clearAll.bind(this));

    this.settingsPane = new UI.Widget.HBox();
    this.settingsPane.show(this.contentElement);
    this.settingsPane.element.classList.add('lighthouse-settings-pane');
    this.settingsPane.element.appendChild(this.startView.settingsToolbar());
    this.showSettingsPaneSetting = Common.Settings.Settings.instance().createSetting(
        'lighthouse-show-settings-toolbar', false, Common.Settings.SettingStorageType.SYNCED);

    this.rightToolbar = lighthouseToolbarContainer.createChild('devtools-toolbar');
    this.rightToolbar.role = 'presentation';
    this.rightToolbar.appendSeparator();
    this.rightToolbar.appendToolbarItem(new UI.Toolbar.ToolbarSettingToggle(
        this.showSettingsPaneSetting, 'gear', i18nString(UIStrings.lighthouseSettings), 'gear-filled'));
    this.showSettingsPaneSetting.addChangeListener(this.updateSettingsPaneVisibility.bind(this));
    this.updateSettingsPaneVisibility();

    this.refreshToolbarUI();
  }

  private updateSettingsPaneVisibility(): void {
    this.settingsPane.element.classList.toggle('hidden', !this.showSettingsPaneSetting.get());
  }

  private toggleSettingsDisplay(show: boolean): void {
    this.rightToolbar.classList.toggle('hidden', !show);
    this.settingsPane.element.classList.toggle('hidden', !show);
    this.updateSettingsPaneVisibility();
  }

  private renderStartView(): void {
    for (const reportWidget of this.cachedRenderedReports.values()) {
      reportWidget.detach();
    }
    this.auditResultsElement.removeChildren();
    this.statusView.hide();

    this.reportSelector.selectNewReport();
    UI.Context.Context.instance().setFlavor(ActiveLighthouseReport, null);
    this.contentElement.classList.toggle('in-progress', false);

    this.startView.show(this.contentElement);
    this.toggleSettingsDisplay(true);
    this.startView.setUnauditableExplanation(this.unauditableExplanation);
    this.startView.setStartButtonEnabled(!this.unauditableExplanation);
    if (!this.unauditableExplanation) {
      void this.startView.updateComplete.then(() => this.startView.focus());
    }
    this.startView.setWarningText(this.warningText);

    this.newButton.setEnabled(false);
    this.refreshToolbarUI();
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
    this.toggleSettingsDisplay(false);
    this.contentElement.classList.toggle('in-progress', false);
    this.startView.hideWidget();
    this.statusView.hide();
    for (const reportWidget of this.cachedRenderedReports.values()) {
      reportWidget.detach();
    }
    this.auditResultsElement.removeChildren();
    this.newButton.setEnabled(true);
    this.refreshToolbarUI();

    UI.Context.Context.instance().setFlavor(ActiveLighthouseReport, new ActiveLighthouseReport(lighthouseResult));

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

export class ReportRevealer implements Common.Revealer.Revealer<ActiveLighthouseReport> {
  async reveal(report: ActiveLighthouseReport): Promise<void> {
    await UI.ViewManager.ViewManager.instance().showView('lighthouse');
    LighthousePanel.instance().selectReport(report.report);
  }
}

// Copyright 2013 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Common from '../../core/common/common.js';
import * as Root from '../../core/root/root.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as SettingsUI from '../../ui/settings/settings.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';

import {ElementsPanel} from './ElementsPanel.js';

// Matches CDP Input/Overlay modifier bitfield: Alt=1, Ctrl=2, Meta/Command=4, Shift=8.
const ALT_MODIFIER = 1;
const CTRL_MODIFIER = 2;
const META_MODIFIER = 4;
const SHIFT_MODIFIER = 8;

export class InspectElementModeController implements SDK.TargetManager.SDKModelObserver<SDK.OverlayModel.OverlayModel>,
                                                     Disposable {
  readonly #toggleSearchAction: UI.ActionRegistration.Action;
  #mode: Protocol.Overlay.InspectMode;
  readonly #showDetailedInspectTooltipSetting: Common.Settings.Setting<boolean>;
  #overlayLoggable?: object;
  readonly #disposables = new DisposableStack();

  constructor() {
    this.#toggleSearchAction = UI.ActionRegistry.ActionRegistry.instance().getAction('elements.toggle-element-search');
    this.#mode = Protocol.Overlay.InspectMode.None;
    this.#disposables.use(SDK.TargetManager.TargetManager.instance().addEventListener(
        SDK.TargetManager.Events.SUSPEND_STATE_CHANGED, this.#suspendStateChanged, this));
    this.#disposables.use(SDK.TargetManager.TargetManager.instance().addModelListener(
        SDK.OverlayModel.OverlayModel, SDK.OverlayModel.Events.EXITED_INSPECT_MODE, this.#onExitedInspectMode, this,
        {scoped: true}));
    const inspectNodeHandler = this.#inspectNode.bind(this);
    SDK.OverlayModel.OverlayModel.setInspectNodeHandler(inspectNodeHandler);
    this.#disposables.defer(() => {
      if (SDK.OverlayModel.OverlayModel.inspectNodeHandler === inspectNodeHandler) {
        SDK.OverlayModel.OverlayModel.setInspectNodeHandler(null);
      }
    });
    this.#disposables.use(
        SDK.TargetManager.TargetManager.instance().observeModels(SDK.OverlayModel.OverlayModel, this, {scoped: true}));

    this.#showDetailedInspectTooltipSetting = Common.Settings.Settings.instance().resolve(
        SettingsUI.ElementsSettings.showDetailedInspectTooltipSettingDescriptor);
    this.#disposables.use(
        this.#showDetailedInspectTooltipSetting.addChangeListener(this.#showDetailedInspectTooltipChanged, this));

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.keyCode !== UI.KeyboardShortcut.Keys.Esc.code) {
        return;
      }
      if (!this.#isInInspectElementMode()) {
        return;
      }
      this.#setMode(Protocol.Overlay.InspectMode.None);
      event.consume(true);
      void VisualLogging.logKeyDown(null, event, 'cancel-inspect-mode');
    };
    document.addEventListener('keydown', onKeyDown, true);
    this.#disposables.defer(() => document.removeEventListener('keydown', onKeyDown, true));
  }

  [Symbol.dispose](): void {
    this.#disposables.dispose();
  }

  static instance({forceNew}: {
    forceNew: boolean,
  } = {forceNew: false}): InspectElementModeController {
    const context = Root.DevToolsContext.globalInstance();
    if (!context.has(InspectElementModeController) || forceNew) {
      if (context.has(InspectElementModeController)) {
        context.get(InspectElementModeController)[Symbol.dispose]();
      }
      context.set(InspectElementModeController, new InspectElementModeController());
    }

    return context.get(InspectElementModeController);
  }

  modelAdded(overlayModel: SDK.OverlayModel.OverlayModel): void {
    // When DevTools are opening in the inspect element mode, the first target comes in
    // much later than the InspectorFrontendAPI.enterInspectElementMode event.
    if (this.#mode === Protocol.Overlay.InspectMode.None) {
      return;
    }
    void overlayModel.setInspectMode(this.#mode, this.#showDetailedInspectTooltipSetting.get());
  }

  modelRemoved(_overlayModel: SDK.OverlayModel.OverlayModel): void {
  }

  #isInInspectElementMode(): boolean {
    return this.#mode !== Protocol.Overlay.InspectMode.None;
  }

  #isInspectElementOverlayMode(mode: Protocol.Overlay.InspectMode): boolean {
    return mode === Protocol.Overlay.InspectMode.SearchForNode ||
        mode === Protocol.Overlay.InspectMode.SearchForUAShadowDOM;
  }

  toggleInspectMode(): void {
    let mode;
    if (this.#isInInspectElementMode()) {
      mode = Protocol.Overlay.InspectMode.None;
    } else {
      mode = Common.Settings.Settings.instance()
                 .resolve(SettingsUI.ElementsSettings.showUAShadowDOMSettingDescriptor)
                 .get() ?
          Protocol.Overlay.InspectMode.SearchForUAShadowDOM :
          Protocol.Overlay.InspectMode.SearchForNode;
    }
    this.#setMode(mode);
  }

  captureScreenshotMode(): void {
    this.#setMode(Protocol.Overlay.InspectMode.CaptureAreaScreenshot);
  }

  #onExitedInspectMode(event: Common.EventTarget.EventTargetEvent<SDK.OverlayModel.InspectModeExitData>): void {
    const {reason, modifiers = 0} = event.data;
    if (reason === SDK.OverlayModel.InspectModeExitReason.NODE_INSPECTED && this.#overlayLoggable) {
      VisualLogging.logClick(this.#overlayLoggable, new MouseEvent('click', {
                               altKey: (modifiers & ALT_MODIFIER) !== 0,
                               ctrlKey: (modifiers & CTRL_MODIFIER) !== 0,
                               metaKey: (modifiers & META_MODIFIER) !== 0,
                               shiftKey: (modifiers & SHIFT_MODIFIER) !== 0,
                             }));
    }
    if (reason === SDK.OverlayModel.InspectModeExitReason.NODE_INSPECTED && (modifiers & ALT_MODIFIER) !== 0 &&
        !UI.Context.Context.instance().flavor(Common.ReturnToPanel.ReturnToPanelFlavor)) {
      return;
    }
    this.#setMode(Protocol.Overlay.InspectMode.None);
  }

  #setMode(mode: Protocol.Overlay.InspectMode): void {
    if (SDK.TargetManager.TargetManager.instance().allTargetsSuspended()) {
      return;
    }
    this.#mode = mode;
    const isInspectOverlay = this.#isInspectElementOverlayMode(mode);
    if (isInspectOverlay && !this.#overlayLoggable) {
      this.#overlayLoggable = {};
      VisualLogging.registerLoggable(this.#overlayLoggable, `${VisualLogging.canvas('inspect-overlay')}`, null,
                                     new DOMRect(0, 0, 1, 1));
    } else if (!isInspectOverlay && this.#overlayLoggable) {
      VisualLogging.logResize(this.#overlayLoggable, new DOMRect(0, 0, 0, 0));
      this.#overlayLoggable = undefined;
    }
    for (const overlayModel of SDK.TargetManager.TargetManager.instance().models(SDK.OverlayModel.OverlayModel,
                                                                                 {scoped: true})) {
      void overlayModel.setInspectMode(mode, this.#showDetailedInspectTooltipSetting.get());
    }
    this.#toggleSearchAction.setToggled(this.#isInInspectElementMode());
  }

  #suspendStateChanged(): void {
    if (!SDK.TargetManager.TargetManager.instance().allTargetsSuspended()) {
      return;
    }

    this.#mode = Protocol.Overlay.InspectMode.None;
    if (this.#overlayLoggable) {
      VisualLogging.logResize(this.#overlayLoggable, new DOMRect(0, 0, 0, 0));
      this.#overlayLoggable = undefined;
    }
    this.#toggleSearchAction.setToggled(false);
  }

  #inspectNode(node: SDK.DOMModel.DOMNode): Promise<void> {
    const returnToPanel = UI.Context.Context.instance().flavor(Common.ReturnToPanel.ReturnToPanelFlavor);
    UI.Context.Context.instance().setFlavor(Common.ReturnToPanel.ReturnToPanelFlavor, null);

    if (returnToPanel) {
      return ElementsPanel.instance()
          .revealAndSelectNode(node, {showPanel: false, highlightInOverlay: false})
          .then(() => {
            void UI.ViewManager.ViewManager.instance().showView(returnToPanel.viewId, false, false);
          });
    }
    return ElementsPanel.instance().revealAndSelectNode(
        node, {showPanel: true, focusNode: true, highlightInOverlay: false});
  }

  #showDetailedInspectTooltipChanged(): void {
    this.#setMode(this.#mode);
  }
}

export class ToggleSearchActionDelegate implements UI.ActionRegistration.ActionDelegate {
  handleAction(_context: UI.Context.Context, actionId: string): boolean {
    if (Root.Runtime.Runtime.queryParam('isSharedWorker')) {
      return false;
    }

    const inspectElementModeController = InspectElementModeController.instance();
    if (!inspectElementModeController) {
      return false;
    }
    if (actionId === 'elements.toggle-element-search') {
      inspectElementModeController.toggleInspectMode();
    } else if (actionId === 'elements.capture-area-screenshot') {
      inspectElementModeController.captureScreenshotMode();
    }
    return true;
  }
}

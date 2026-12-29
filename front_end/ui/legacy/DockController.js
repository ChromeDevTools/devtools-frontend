// Copyright 2012 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';
import * as SettingsUI from '../settings/settings.js';
import { LiveAnnouncer } from './ARIAUtils.js';
import { ToolbarButton } from './Toolbar.js';
const UIStrings = {
    /**
     * @description Tooltip text for the close DevTools button in the main toolbar.
     */
    close: 'Close',
    /**
     * @description Announcement text for screen readers when DevTools is undocked.
     */
    devtoolsUndocked: 'DevTools is undocked',
    /**
     * @description Announcement text for screen readers when DevTools is docked to a side of the browser window.
     * @example {bottom} PH1
     */
    devToolsDockedTo: 'DevTools is docked to {PH1}',
};
const str_ = i18n.i18n.registerUIStrings('ui/legacy/DockController.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
let dockControllerInstance;
export class DockController extends Common.ObjectWrapper.ObjectWrapper {
    #canDock;
    closeButton;
    currentDockStateSetting;
    lastDockStateSetting;
    #dockSide = undefined;
    /**
     * Incremented for every dock side change, so that responses from the embedder
     * for superseded changes can be told apart from the response to the latest one.
     */
    #dockSideChangeId = 0;
    constructor(canDock) {
        super();
        this.#canDock = canDock;
        this.closeButton = new ToolbarButton(i18nString(UIStrings.close), 'cross');
        this.closeButton.element.setAttribute('jslog', `${VisualLogging.close().track({ click: true })}`);
        this.closeButton.element.classList.add('close-devtools');
        this.closeButton.addEventListener("Click" /* ToolbarButton.Events.CLICK */, Host.InspectorFrontendHost.InspectorFrontendHostInstance.closeWindow.bind(Host.InspectorFrontendHost.InspectorFrontendHostInstance));
        this.currentDockStateSetting =
            Common.Settings.Settings.instance().resolve(SettingsUI.MainSettings.currentDockStateSettingDescriptor);
        this.lastDockStateSetting = Common.Settings.Settings.instance().createSetting('last-dock-state', "bottom" /* DockState.BOTTOM */);
        if (!canDock) {
            this.#dockSide = "undocked" /* DockState.UNDOCKED */;
            this.closeButton.setVisible(false);
            return;
        }
        if (states.indexOf(this.currentDockStateSetting.get()) === -1) {
            this.currentDockStateSetting.set("right" /* DockState.RIGHT */);
        }
        if (states.indexOf(this.lastDockStateSetting.get()) === -1) {
            this.lastDockStateSetting.set("bottom" /* DockState.BOTTOM */);
        }
        this.currentDockStateSetting.addChangeListener(this.dockSideChanged, this);
    }
    static instance(opts = { forceNew: null, canDock: false }) {
        const { forceNew, canDock } = opts;
        if (!dockControllerInstance || forceNew) {
            DockController.removeInstance();
            dockControllerInstance = new DockController(canDock);
        }
        return dockControllerInstance;
    }
    static removeInstance() {
        if (dockControllerInstance) {
            dockControllerInstance.#dispose();
        }
        dockControllerInstance = undefined;
    }
    /**
     * Removes the dock side class that this controller added to the body, and
     * stops this controller from reacting to setting changes.
     */
    #dispose() {
        if (this.#dockSide !== undefined) {
            document.body.classList.remove(this.#dockSide);
        }
        this.currentDockStateSetting.removeChangeListener(this.dockSideChanged, this);
    }
    initialize() {
        if (!this.#canDock) {
            return;
        }
        this.dockSideChanged();
    }
    dockSideChanged() {
        this.setDockSide(this.currentDockStateSetting.get());
    }
    dockSide() {
        return this.#dockSide;
    }
    /**
     * Whether the DevTools can be docked, used to determine if we show docking UI.
     * Set via `Root.Runtime.Runtime.queryParam('can_dock')`. See https://cs.chromium.org/can_dock+f:window
     *
     * Shouldn't be used as a heuristic for target connection state.
     */
    canDock() {
        return this.#canDock;
    }
    isVertical() {
        return this.#dockSide === "right" /* DockState.RIGHT */ || this.#dockSide === "left" /* DockState.LEFT */;
    }
    setDockSide(dockSide) {
        if (states.indexOf(dockSide) === -1) {
            // If the side is invalid, default to a valid one
            dockSide = states[0];
        }
        if (this.#dockSide === dockSide) {
            return;
        }
        if (this.#dockSide !== undefined) {
            document.body.classList.remove(this.#dockSide);
        }
        document.body.classList.add(dockSide);
        if (this.#dockSide) {
            this.lastDockStateSetting.set(this.#dockSide);
        }
        const eventData = { from: this.#dockSide, to: dockSide };
        this.dispatchEventToListeners("BeforeDockSideChanged" /* Events.BEFORE_DOCK_SIDE_CHANGED */, eventData);
        console.timeStamp('DockController.setIsDocked');
        this.#dockSide = dockSide;
        this.currentDockStateSetting.set(dockSide);
        const dockSideChangeId = ++this.#dockSideChangeId;
        Host.InspectorFrontendHost.InspectorFrontendHostInstance.setIsDocked(dockSide !== "undocked" /* DockState.UNDOCKED */, this.setIsDockedResponse.bind(this, eventData, dockSideChangeId));
        this.closeButton.setVisible(this.#dockSide !== "undocked" /* DockState.UNDOCKED */);
        this.dispatchEventToListeners("DockSideChanged" /* Events.DOCK_SIDE_CHANGED */, eventData);
    }
    setIsDockedResponse(eventData, dockSideChangeId) {
        if (dockSideChangeId !== this.#dockSideChangeId) {
            // The dock side was changed again before the embedder acknowledged this change. Only report the
            // latest change, otherwise listeners would finish a transition that is no longer current.
            return;
        }
        this.dispatchEventToListeners("AfterDockSideChanged" /* Events.AFTER_DOCK_SIDE_CHANGED */, eventData);
        this.announceDockLocation();
    }
    toggleDockSide() {
        if (this.lastDockStateSetting.get() === this.currentDockStateSetting.get()) {
            const index = states.indexOf(this.currentDockStateSetting.get()) || 0;
            this.lastDockStateSetting.set(states[(index + 1) % states.length]);
        }
        this.setDockSide(this.lastDockStateSetting.get());
    }
    announceDockLocation() {
        if (this.#dockSide === "undocked" /* DockState.UNDOCKED */) {
            LiveAnnouncer.alert(i18nString(UIStrings.devtoolsUndocked));
        }
        else {
            LiveAnnouncer.alert(i18nString(UIStrings.devToolsDockedTo, { PH1: this.#dockSide || '' }));
        }
    }
}
export var DockState;
(function (DockState) {
    DockState["BOTTOM"] = "bottom";
    DockState["RIGHT"] = "right";
    DockState["LEFT"] = "left";
    DockState["UNDOCKED"] = "undocked";
})(DockState || (DockState = {}));
const states = ["right" /* DockState.RIGHT */, "bottom" /* DockState.BOTTOM */, "left" /* DockState.LEFT */, "undocked" /* DockState.UNDOCKED */];
// Use BeforeDockSideChanged to do something before all the UI bits are updated,
// DockSideChanged to update UI, and AfterDockSideChanged to perform actions
// after frontend is docked/undocked in the browser.
// If the dock side changes again before the browser acknowledges a change,
// AfterDockSideChanged is only dispatched for the latest change.
export var Events;
(function (Events) {
    Events["BEFORE_DOCK_SIDE_CHANGED"] = "BeforeDockSideChanged";
    Events["DOCK_SIDE_CHANGED"] = "DockSideChanged";
    Events["AFTER_DOCK_SIDE_CHANGED"] = "AfterDockSideChanged";
})(Events || (Events = {}));
export class ToggleDockActionDelegate {
    handleAction(_context, _actionId) {
        DockController.instance().toggleDockSide();
        return true;
    }
}
let closeButtonProviderInstance;
export class CloseButtonProvider {
    static instance(opts = { forceNew: null }) {
        const { forceNew } = opts;
        if (!closeButtonProviderInstance || forceNew) {
            closeButtonProviderInstance = new CloseButtonProvider();
        }
        return closeButtonProviderInstance;
    }
    item() {
        return DockController.instance().closeButton;
    }
}
//# sourceMappingURL=DockController.js.map
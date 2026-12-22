// Copyright 2012 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
/* eslint-disable @devtools/no-imperative-dom-api */
import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import { nothing, render } from '../../ui/lit/lit.js';
import * as Buttons from '../components/buttons/buttons.js';
import * as VisualLogging from '../visual_logging/visual_logging.js';
import * as ARIAUtils from './ARIAUtils.js';
import dialogStyles from './dialog.css.js';
import { GlassPane } from './GlassPane.js';
import { InspectorView } from './InspectorView.js';
import { KeyboardShortcut, Keys } from './KeyboardShortcut.js';
import { Widget, WidgetFocusRestorer } from './Widget.js';
const UIStrings = {
    /**
     * @description Tooltip text and accessible label for the close button in a dialog.
     */
    close: 'Close',
};
const str_ = i18n.i18n.registerUIStrings('ui/legacy/Dialog.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
const DialogBase = Common.ObjectWrapper.eventMixin(GlassPane);
export class Dialog extends DialogBase {
    tabIndexBehavior = "DisableAllTabIndex" /* OutsideTabIndexBehavior.DISABLE_ALL_OUTSIDE_TAB_INDEX */;
    tabIndexMap = new Map();
    focusRestorer = null;
    closeOnEscape = true;
    targetDocument = null;
    targetDocumentKeyDownHandler;
    escapeKeyCallback = null;
    constructor(jslogContext) {
        super();
        this.registerRequiredCSS(dialogStyles);
        this.contentElement.tabIndex = 0;
        this.contentElement.addEventListener('focus', () => this.widget().focus(), false);
        if (jslogContext) {
            this.jslogContext = jslogContext;
        }
        this.setPointerEventsBehavior("BlockedByGlassPane" /* PointerEventsBehavior.BLOCKED_BY_GLASS_PANE */);
        this.setOutsideClickCallback(event => {
            // If there are stacked dialogs, we only want to
            // handle the outside click for the top most dialog.
            if (Dialog.getInstance() !== this) {
                return;
            }
            this.hide();
            event.consume(true);
        });
        ARIAUtils.markAsModalDialog(this.contentElement);
        this.targetDocumentKeyDownHandler = this.onKeyDown.bind(this);
    }
    set jslogContext(jslogContext) {
        if (jslogContext) {
            this.contentElement.setAttribute('jslog', `${VisualLogging.dialog(jslogContext).track({ resize: true })}`);
        }
        else {
            this.contentElement.removeAttribute('jslog');
        }
    }
    static hasInstance() {
        return Dialog.dialogs.length > 0;
    }
    /**
     * If there is only one dialog, returns that.
     * If there are stacked dialogs, returns the topmost one.
     */
    static getInstance() {
        return Dialog.dialogs[Dialog.dialogs.length - 1] || null;
    }
    /**
     * `stack` parameter is needed for being able to open a dialog on top
     * of an existing dialog. The main reason is, Settings Tab is
     * implemented as a Dialog. So, if we want to open a dialog on the
     * Settings Tab, we need to stack it on top of that dialog.
     *
     * @param where Container element of the dialog.
     * @param stack Whether to open this dialog on top of an existing dialog.
     */
    show(where, stack) {
        const document = (where instanceof Document ? where : (where || InspectorView.instance().element).ownerDocument);
        this.targetDocument = document;
        this.targetDocument.addEventListener('keydown', this.targetDocumentKeyDownHandler, true);
        if (!stack && Dialog.dialogs.length) {
            Dialog.dialogs.forEach(dialog => dialog.hide());
        }
        Dialog.dialogs.push(this);
        this.disableTabIndexOnElements(document);
        super.show(document);
        this.focusRestorer = new WidgetFocusRestorer(this.widget());
    }
    hide() {
        if (this.focusRestorer) {
            this.focusRestorer.restore();
        }
        super.hide();
        if (this.targetDocument) {
            this.targetDocument.removeEventListener('keydown', this.targetDocumentKeyDownHandler, true);
        }
        this.restoreTabIndexOnElements();
        this.dispatchEventToListeners("hidden" /* Events.HIDDEN */);
        const index = Dialog.dialogs.indexOf(this);
        if (index !== -1) {
            Dialog.dialogs.splice(index, 1);
        }
    }
    setAriaLabel(label) {
        ARIAUtils.setLabel(this.contentElement, label);
    }
    setCloseOnEscape(close) {
        this.closeOnEscape = close;
    }
    setEscapeKeyCallback(callback) {
        this.escapeKeyCallback = callback;
    }
    addCloseButton() {
        const button = new Buttons.Button.Button();
        button.data = {
            variant: "icon" /* Buttons.Button.Variant.ICON */,
            iconName: 'cross',
            accessibleLabel: i18nString(UIStrings.close),
            jslogContext: 'dialog-close',
            title: i18nString(UIStrings.close),
        };
        button.classList.add('dialog-close-button');
        button.addEventListener('click', this.hide.bind(this));
        this.contentElement.appendChild(button);
    }
    setOutsideTabIndexBehavior(tabIndexBehavior) {
        this.tabIndexBehavior = tabIndexBehavior;
    }
    disableTabIndexOnElements(document) {
        if (this.tabIndexBehavior === "PreserveTabIndex" /* OutsideTabIndexBehavior.PRESERVE_TAB_INDEX */) {
            return;
        }
        let exclusionSet = null;
        if (this.tabIndexBehavior === "PreserveMainViewTabIndex" /* OutsideTabIndexBehavior.PRESERVE_MAIN_VIEW_TAB_INDEX */) {
            exclusionSet = this.getMainWidgetTabIndexElements(InspectorView.instance().ownerSplit());
        }
        this.tabIndexMap.clear();
        let node = document;
        for (; node; node = node.traverseNextNode(document)) {
            if (node instanceof HTMLElement) {
                const element = (node);
                const tabIndex = element.tabIndex;
                if (!exclusionSet?.has(element)) {
                    if (tabIndex >= 0) {
                        this.tabIndexMap.set(element, tabIndex);
                        element.tabIndex = -1;
                    }
                    else if (element.hasAttribute('contenteditable')) {
                        this.tabIndexMap.set(element, element.hasAttribute('tabindex') ? tabIndex : 0);
                        element.tabIndex = -1;
                    }
                }
            }
        }
    }
    getMainWidgetTabIndexElements(splitWidget) {
        const elementSet = new Set();
        if (!splitWidget) {
            return elementSet;
        }
        const mainWidget = splitWidget.mainWidget();
        if (!mainWidget?.element) {
            return elementSet;
        }
        let node = mainWidget.element;
        for (; node; node = node.traverseNextNode(mainWidget.element)) {
            if (!(node instanceof HTMLElement)) {
                continue;
            }
            const element = (node);
            const tabIndex = element.tabIndex;
            if (tabIndex < 0) {
                continue;
            }
            elementSet.add(element);
        }
        return elementSet;
    }
    restoreTabIndexOnElements() {
        for (const element of this.tabIndexMap.keys()) {
            element.tabIndex = this.tabIndexMap.get(element);
        }
        this.tabIndexMap.clear();
    }
    onKeyDown(event) {
        const keyboardEvent = event;
        if (Dialog.getInstance() !== this) {
            return;
        }
        if (keyboardEvent.keyCode === Keys.Esc.code && KeyboardShortcut.hasNoModifiers(event)) {
            if (this.escapeKeyCallback) {
                this.escapeKeyCallback(event);
            }
            if (event.handled) {
                return;
            }
            if (this.closeOnEscape) {
                event.consume(true);
                // Capture on document consumes Escape before it reaches LoggingDriver,
                // and focus may be outside the dialog, so log Escape here rather than
                // using track({keydown: 'Escape'}) on contentElement.
                if (VisualLogging.needsLogging(this.contentElement)) {
                    void VisualLogging.logKeyDown(this.contentElement, event, 'escape');
                }
                this.hide();
            }
        }
    }
    static dialogs = [];
}
export var Events;
(function (Events) {
    Events["HIDDEN"] = "hidden";
})(Events || (Events = {}));
export var OutsideTabIndexBehavior;
(function (OutsideTabIndexBehavior) {
    OutsideTabIndexBehavior["DISABLE_ALL_OUTSIDE_TAB_INDEX"] = "DisableAllTabIndex";
    OutsideTabIndexBehavior["PRESERVE_MAIN_VIEW_TAB_INDEX"] = "PreserveMainViewTabIndex";
    OutsideTabIndexBehavior["PRESERVE_TAB_INDEX"] = "PreserveTabIndex";
})(OutsideTabIndexBehavior || (OutsideTabIndexBehavior = {}));
const DialogWidgetBase = Common.ObjectWrapper.eventMixin(Widget);
export class DialogWidget extends DialogWidgetBase {
    #open = false;
    #jslogContext = '';
    #dialogStack = false;
    #content = nothing;
    #dialog = new Dialog();
    constructor(element) {
        super(element);
        this.#dialog.setSizeBehavior("MeasureContent" /* SizeBehavior.MEASURE_CONTENT */);
        this.#dialog.contentElement.tabIndex = -1;
        this.#dialog.addEventListener("hidden" /* Events.HIDDEN */, () => {
            this.#open = false;
            this.dispatchEventToListeners("hidden" /* Events.HIDDEN */);
        });
    }
    get open() {
        return this.#open;
    }
    set open(open) {
        if (this.#open !== open) {
            this.#open = open;
            this.requestUpdate();
        }
    }
    get dialogStack() {
        return this.#dialogStack;
    }
    set dialogStack(dialogStack) {
        if (this.#dialogStack !== dialogStack) {
            this.#dialogStack = dialogStack;
            this.requestUpdate();
        }
    }
    get content() {
        return this.#content;
    }
    set content(content) {
        this.#content = content;
        this.requestUpdate();
    }
    get jslogContext() {
        return this.#jslogContext;
    }
    set jslogContext(jslogContext) {
        if (this.#jslogContext !== jslogContext) {
            this.#jslogContext = jslogContext;
            this.#dialog.jslogContext = jslogContext;
            this.requestUpdate();
        }
    }
    wasShown() {
        super.wasShown();
        this.requestUpdate();
    }
    willHide() {
        super.willHide();
        this.#dialog.hide();
    }
    onDetach() {
        super.onDetach();
        this.#dialog.hide();
    }
    performUpdate() {
        if (this.open) {
            // eslint-disable-next-line @devtools/no-lit-render-outside-of-view
            render(this.#content ?? nothing, this.#dialog.contentElement);
            if (this.#dialog.isHidden()) {
                this.#dialog.show(this.contentElement.ownerDocument, this.#dialogStack);
                this.#dialog.contentElement.focus();
            }
            else {
                this.#dialog.positionContent();
            }
        }
        else if (this.#dialog.isShowing()) {
            this.#dialog.hide();
        }
    }
}
//# sourceMappingURL=Dialog.js.map
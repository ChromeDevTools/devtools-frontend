var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// ../../front_end/ui/components/dialogs/ButtonDialog.ts
var ButtonDialog_exports = {};
__export(ButtonDialog_exports, {
  ButtonDialog: () => ButtonDialog
});
import * as ComponentHelpers2 from "../helpers/helpers.js";
import {
  Directives,
  html as html2,
  render as render2
} from "../../lit/lit.js";

// gen/front_end/ui/components/dialogs/buttonDialog.css.js
var buttonDialog_css_default = `/*
 * Copyright 2024 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host {
  white-space: normal;
}

/*# sourceURL=${import.meta.resolve("./buttonDialog.css")} */`;

// ../../front_end/ui/components/dialogs/Dialog.ts
var Dialog_exports = {};
__export(Dialog_exports, {
  AnimationEndedEvent: () => AnimationEndedEvent,
  CONNECTOR_HEIGHT: () => CONNECTOR_HEIGHT,
  ClickOutsideDialogEvent: () => ClickOutsideDialogEvent,
  DIALOG_PADDING_FROM_WINDOW: () => DIALOG_PADDING_FROM_WINDOW,
  DIALOG_SIDE_PADDING: () => DIALOG_SIDE_PADDING,
  DIALOG_VERTICAL_PADDING: () => DIALOG_VERTICAL_PADDING,
  Dialog: () => Dialog,
  DialogHorizontalAlignment: () => DialogHorizontalAlignment,
  DialogState: () => DialogState,
  DialogVerticalPosition: () => DialogVerticalPosition,
  ForcedDialogClose: () => ForcedDialogClose,
  MODAL: () => MODAL,
  PointerLeftDialogEvent: () => PointerLeftDialogEvent
});
import * as i18n from "../../../core/i18n/i18n.js";
import * as Platform from "../../../core/platform/platform.js";
import * as ComponentHelpers from "../helpers/helpers.js";
import * as RenderCoordinator from "../render_coordinator/render_coordinator.js";
import * as Lit from "../../lit/lit.js";
import * as VisualLogging from "../../visual_logging/visual_logging.js";
import * as UI from "../../legacy/legacy.js";
import * as Buttons from "../buttons/buttons.js";

// gen/front_end/ui/components/dialogs/dialog.css.js
var dialog_css_default = `/*
 * Copyright 2023 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host {
  --override-transparent: rgb(0 0 0 / 0%);

  display: var(--dialog-display);
}

dialog::backdrop {
  background: var(--override-transparent);
}

dialog {
  background: transparent;
  border: none;
  top: var(--dialog-top);
  padding: var(--dialog-padding);
  left: var(--dialog-left);
  right: var(--dialog-right);
  margin: var(--dialog-margin);
  margin-left: var(--dialog-margin-left, 0);
  margin-bottom: var(--dialog-margin-bottom);
  animation-name: slideIn;
  animation-duration: 100ms;
  animation-timing-function: cubic-bezier(0, 0, 0.3, 1);
  overflow: hidden;
  filter: drop-shadow(0 4px 8px rgb(0 0 0 / 15%)) drop-shadow(0 1px 3px rgb(0 0 0 / 30%));
}

dialog:focus,
dialog:focus-visible {
  outline: none;
}

#content {
  min-width: var(--content-min-width);
  background: var(--sys-color-base-container-elevated);
  border-radius: var(--sys-shape-corner-small);
  max-height: var(--dialog-max-height);
  max-width: var(--dialog-max-width);
  overflow: auto;
  outline: none;
}

.dialog-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: var(--sys-size-5) var(--sys-size-5) var(--sys-size-5) var(--sys-size-8);

  &:empty {
    padding: 0;
    height: var(--sys-size-7);
  }

  .dialog-header-text {
    font: var(--sys-typescale-body2-medium);
    padding-top: var(--sys-size-3);
  }

  devtools-button {
    margin: 3px;
  }
}

.dialog-content {
  padding: 0 var(--sys-size-8) var(--sys-size-7) var(--sys-size-8);
  overflow: hidden;
}

@keyframes slideIn {
  from {
    transform: translateY(var(--dialog-offset-y));
    opacity: 0%;
  }

  to {
    opacity: 100%;
  }
}

/*# sourceURL=${import.meta.resolve("./dialog.css")} */`;

// ../../front_end/ui/components/dialogs/Dialog.ts
var { html } = Lit;
var UIStrings = {
  /**
   * @description Title of the close button in a dialog.
   */
  close: "Close"
};
var str_ = i18n.i18n.registerUIStrings("ui/components/dialogs/Dialog.ts", UIStrings);
var i18nString = i18n.i18n.getLocalizedString.bind(void 0, str_);
var IS_DIALOG_SUPPORTED = "HTMLDialogElement" in globalThis;
var CONNECTOR_HEIGHT = 10;
var CONNECTOR_WIDTH = 2 * CONNECTOR_HEIGHT;
var DIALOG_ANIMATION_OFFSET = 20;
var DIALOG_SIDE_PADDING = 5;
var DIALOG_VERTICAL_PADDING = 3;
var DIALOG_PADDING_FROM_WINDOW = 3 * CONNECTOR_HEIGHT;
var MODAL = "MODAL";
var Dialog = class extends HTMLElement {
  #shadow = this.attachShadow({ mode: "open" });
  #forceDialogCloseInDevToolsBound = this.#forceDialogCloseInDevToolsMutation.bind(this);
  #handleScrollAttemptBound = this.#handleScrollAttempt.bind(this);
  #props = {
    origin: MODAL,
    position: "bottom" /* BOTTOM */,
    horizontalAlignment: "center" /* CENTER */,
    getConnectorCustomXPosition: null,
    dialogShownCallback: null,
    closeOnESC: true,
    closeOnScroll: true,
    closeButton: false,
    dialogTitle: "",
    jslogContext: "",
    state: "expanded" /* EXPANDED */
  };
  #dialog = null;
  #isPendingShowDialog = false;
  #isPendingCloseDialog = false;
  #hitArea = new DOMRect(0, 0, 0, 0);
  #dialogClientRect = new DOMRect(0, 0, 0, 0);
  #bestVerticalPosition = null;
  #bestHorizontalAlignment = null;
  #devtoolsMutationObserver = new MutationObserver((mutations) => {
    if (this.#props.expectedMutationsSelector) {
      const allExcluded = mutations.every((mutation) => {
        return mutation.target instanceof Element && mutation.target.matches(this.#props.expectedMutationsSelector ?? "");
      });
      if (allExcluded) {
        return;
      }
    }
    this.#forceDialogCloseInDevToolsBound();
  });
  #dialogResizeObserver = new ResizeObserver(this.#updateDialogBounds.bind(this));
  #devToolsBoundingElement = UI.UIUtils.getDevToolsBoundingElement();
  // We bind here because we have to listen to keydowns on the entire window,
  // not on the Dialog element itself. This is because if the user has the
  // dialog open, but their focus is elsewhere, and they hit ESC, we should
  // still close the dialog.
  #onKeyDownBound = this.#onKeyDown.bind(this);
  get origin() {
    return this.#props.origin;
  }
  set origin(origin) {
    this.#props.origin = origin;
    this.#onStateChange();
  }
  set expectedMutationsSelector(mutationSelector) {
    this.#props.expectedMutationsSelector = mutationSelector;
  }
  get expectedMutationsSelector() {
    return this.#props.expectedMutationsSelector;
  }
  get position() {
    return this.#props.position;
  }
  set position(position) {
    this.#props.position = position;
    this.#onStateChange();
  }
  get horizontalAlignment() {
    return this.#props.horizontalAlignment;
  }
  set horizontalAlignment(alignment) {
    this.#props.horizontalAlignment = alignment;
    this.#onStateChange();
  }
  get bestVerticalPosition() {
    return this.#bestVerticalPosition;
  }
  get bestHorizontalAlignment() {
    return this.#bestHorizontalAlignment;
  }
  get getConnectorCustomXPosition() {
    return this.#props.getConnectorCustomXPosition;
  }
  set getConnectorCustomXPosition(connectorXPosition) {
    this.#props.getConnectorCustomXPosition = connectorXPosition;
    this.#onStateChange();
  }
  get dialogShownCallback() {
    return this.#props.dialogShownCallback;
  }
  get jslogContext() {
    return this.#props.jslogContext;
  }
  set dialogShownCallback(dialogShownCallback) {
    this.#props.dialogShownCallback = dialogShownCallback;
    this.#onStateChange();
  }
  set closeOnESC(closeOnESC) {
    this.#props.closeOnESC = closeOnESC;
    this.#onStateChange();
  }
  set closeOnScroll(closeOnScroll) {
    this.#props.closeOnScroll = closeOnScroll;
    this.#onStateChange();
  }
  set closeButton(closeButton) {
    this.#props.closeButton = closeButton;
    this.#onStateChange();
  }
  set dialogTitle(dialogTitle) {
    this.#props.dialogTitle = dialogTitle;
    this.#onStateChange();
  }
  set jslogContext(jslogContext) {
    this.#props.jslogContext = jslogContext;
    this.#onStateChange();
  }
  set state(state) {
    this.#props.state = state;
    if (this.#props.state === "collapsed" /* COLLAPSED */ || this.#props.state === "disabled" /* DISABLED */) {
      this.#forceDialogCloseInDevToolsBound();
    }
    this.#onStateChange();
  }
  #updateDialogBounds() {
    this.#dialogClientRect = this.#getDialog().getBoundingClientRect();
  }
  #onStateChange() {
    void ComponentHelpers.ScheduledRender.scheduleRender(this, this.#render);
  }
  connectedCallback() {
    window.addEventListener("resize", this.#forceDialogCloseInDevToolsBound);
    this.#devtoolsMutationObserver.observe(this.#devToolsBoundingElement, { childList: true, subtree: true });
    this.#devToolsBoundingElement.addEventListener("wheel", this.#handleScrollAttemptBound);
    this.style.setProperty("--dialog-padding", "0");
    this.style.setProperty("--dialog-display", IS_DIALOG_SUPPORTED ? "block" : "none");
    this.style.setProperty("--override-dialog-content-border", `${CONNECTOR_HEIGHT}px solid transparent`);
    this.style.setProperty("--dialog-padding", `${DIALOG_VERTICAL_PADDING}px ${DIALOG_SIDE_PADDING}px`);
  }
  disconnectedCallback() {
    window.removeEventListener("resize", this.#forceDialogCloseInDevToolsBound);
    this.#devToolsBoundingElement.removeEventListener("wheel", this.#handleScrollAttemptBound);
    this.#devtoolsMutationObserver.disconnect();
    this.#dialogResizeObserver.disconnect();
  }
  #getDialog() {
    if (!this.#dialog) {
      this.#dialog = this.#shadow.querySelector("dialog");
      if (!this.#dialog) {
        throw new Error("Dialog not found");
      }
      this.#dialogResizeObserver.observe(this.#dialog);
    }
    return this.#dialog;
  }
  getHitArea() {
    return this.#hitArea;
  }
  async setDialogVisible(show) {
    if (show) {
      await this.#showDialog();
      return;
    }
    this.#closeDialog();
  }
  async #handlePointerEvent(evt) {
    evt.stopPropagation();
    if (evt instanceof PointerEvent && evt.pointerType === "") {
      return;
    }
    const eventWasInDialogContent = this.#mouseEventWasInDialogContent(evt);
    const eventWasInHitArea = this.#mouseEventWasInHitArea(evt);
    if (eventWasInDialogContent) {
      return;
    }
    if (evt.type === "pointermove") {
      if (eventWasInHitArea) {
        return;
      }
      this.dispatchEvent(new PointerLeftDialogEvent());
      return;
    }
    this.dispatchEvent(new ClickOutsideDialogEvent());
  }
  #animationEndedEvent() {
    this.dispatchEvent(new AnimationEndedEvent());
  }
  #mouseEventWasInDialogContent(evt) {
    const dialogBounds = this.#dialogClientRect;
    let animationOffSetValue = this.bestVerticalPosition === "bottom" /* BOTTOM */ ? DIALOG_ANIMATION_OFFSET : -1 * DIALOG_ANIMATION_OFFSET;
    if (this.#props.origin === MODAL) {
      animationOffSetValue = 0;
    }
    const eventWasDialogContentX = evt.pageX >= dialogBounds.left && evt.pageX <= dialogBounds.left + dialogBounds.width;
    const eventWasDialogContentY = evt.pageY >= dialogBounds.top + animationOffSetValue && evt.pageY <= dialogBounds.top + dialogBounds.height + animationOffSetValue;
    return eventWasDialogContentX && eventWasDialogContentY;
  }
  #mouseEventWasInHitArea(evt) {
    const hitAreaBounds = this.#hitArea;
    const eventWasInHitAreaX = evt.pageX >= hitAreaBounds.left && evt.pageX <= hitAreaBounds.left + hitAreaBounds.width;
    const eventWasInHitAreaY = evt.pageY >= hitAreaBounds.top && evt.pageY <= hitAreaBounds.top + hitAreaBounds.height;
    return eventWasInHitAreaX && eventWasInHitAreaY;
  }
  #getCoordinatesFromDialogOrigin(origin) {
    if (!origin || origin === MODAL) {
      throw new Error("Dialog origin is null");
    }
    const anchor = origin instanceof Function ? origin() : origin;
    if (anchor instanceof DOMPoint) {
      return { top: anchor.y, bottom: anchor.y, left: anchor.x, right: anchor.x };
    }
    if (anchor instanceof HTMLElement) {
      return anchor.getBoundingClientRect();
    }
    return anchor;
  }
  #getBestHorizontalAlignment(anchorBounds, devtoolsBounds) {
    if (devtoolsBounds.right - anchorBounds.left > anchorBounds.right - devtoolsBounds.left) {
      return "left" /* LEFT */;
    }
    return "right" /* RIGHT */;
  }
  #getBestVerticalPosition(originBounds, dialogHeight, devtoolsBounds) {
    if (originBounds.bottom + dialogHeight > devtoolsBounds.height && originBounds.top - dialogHeight > devtoolsBounds.top) {
      return "top" /* TOP */;
    }
    return "bottom" /* BOTTOM */;
  }
  #positionDialog() {
    if (!this.#props.origin) {
      return;
    }
    this.#isPendingShowDialog = true;
    void RenderCoordinator.read(() => {
      const devtoolsBounds = this.#devToolsBoundingElement.getBoundingClientRect();
      const devToolsWidth = devtoolsBounds.width;
      const devToolsHeight = devtoolsBounds.height;
      const devToolsLeft = devtoolsBounds.left;
      const devToolsTop = devtoolsBounds.top;
      const devToolsRight = devtoolsBounds.right;
      if (this.#props.origin === MODAL) {
        void RenderCoordinator.write(() => {
          this.style.setProperty("--dialog-top", `${devToolsTop}px`);
          this.style.setProperty("--dialog-left", `${devToolsLeft}px`);
          this.style.setProperty("--dialog-margin", "auto");
          this.style.setProperty("--dialog-margin-left", "auto");
          this.style.setProperty("--dialog-margin-bottom", "auto");
          this.style.setProperty("--dialog-max-height", `${devToolsHeight - DIALOG_PADDING_FROM_WINDOW}px`);
          this.style.setProperty("--dialog-max-width", `${devToolsWidth - DIALOG_PADDING_FROM_WINDOW}px`);
          this.style.setProperty("--dialog-right", `${document.body.clientWidth - devToolsRight}px`);
        });
        return;
      }
      const anchor = this.#props.origin;
      const absoluteAnchorBounds = this.#getCoordinatesFromDialogOrigin(anchor);
      const { top: anchorTop, right: anchorRight, bottom: anchorBottom, left: anchorLeft } = absoluteAnchorBounds;
      const originCenterX = (anchorLeft + anchorRight) / 2;
      const hitAreaWidth = anchorRight - anchorLeft + CONNECTOR_HEIGHT;
      const windowWidth = document.body.clientWidth;
      const connectorFixedXValue = this.#props.getConnectorCustomXPosition ? this.#props.getConnectorCustomXPosition() : originCenterX;
      void RenderCoordinator.write(() => {
        this.style.setProperty("--dialog-top", "0");
        const dialog2 = this.#getDialog();
        dialog2.style.visibility = "hidden";
        if (this.#isPendingShowDialog && !dialog2.hasAttribute("open")) {
          if (!dialog2.isConnected) {
            return;
          }
          dialog2.showModal();
          this.setAttribute("open", "");
          this.#isPendingShowDialog = false;
        }
        const { width: dialogWidth, height: dialogHeight } = dialog2.getBoundingClientRect();
        this.#bestHorizontalAlignment = this.#props.horizontalAlignment === "auto" /* AUTO */ ? this.#getBestHorizontalAlignment(absoluteAnchorBounds, devtoolsBounds) : this.#props.horizontalAlignment;
        this.#bestVerticalPosition = this.#props.position === "auto" /* AUTO */ ? this.#getBestVerticalPosition(absoluteAnchorBounds, dialogHeight, devtoolsBounds) : this.#props.position;
        if (this.#bestHorizontalAlignment === "auto" /* AUTO */ || this.#bestVerticalPosition === "auto" /* AUTO */) {
          return;
        }
        this.#hitArea.height = anchorBottom - anchorTop + CONNECTOR_HEIGHT;
        this.#hitArea.width = hitAreaWidth;
        this.style.setProperty(
          "--content-min-width",
          `${connectorFixedXValue - anchorLeft + CONNECTOR_WIDTH + DIALOG_SIDE_PADDING * 2}px`
        );
        this.style.setProperty("--dialog-left", "auto");
        this.style.setProperty("--dialog-right", "auto");
        this.style.setProperty("--dialog-margin", "0");
        switch (this.#bestHorizontalAlignment) {
          case "left" /* LEFT */: {
            const dialogLeft = Math.max(anchorLeft, devToolsLeft);
            const devtoolsRightBorderToDialogLeft = devToolsRight - dialogLeft;
            const dialogMaxWidth = devtoolsRightBorderToDialogLeft - DIALOG_PADDING_FROM_WINDOW;
            this.style.setProperty("--dialog-left", `${dialogLeft}px`);
            this.#hitArea.x = anchorLeft;
            this.style.setProperty("--dialog-max-width", `${dialogMaxWidth}px`);
            break;
          }
          case "right" /* RIGHT */: {
            const windowRightBorderToAnchorRight = windowWidth - anchorRight;
            const windowRightBorderToDevToolsRight = windowWidth - devToolsRight;
            const windowRightBorderToDialogRight = Math.max(windowRightBorderToAnchorRight, windowRightBorderToDevToolsRight);
            const dialogRight = windowWidth - windowRightBorderToDialogRight;
            const devtoolsLeftBorderToDialogRight = dialogRight - devToolsLeft;
            const dialogMaxWidth = devtoolsLeftBorderToDialogRight - DIALOG_PADDING_FROM_WINDOW;
            this.#hitArea.x = windowWidth - windowRightBorderToDialogRight - hitAreaWidth;
            this.style.setProperty("--dialog-right", `${windowRightBorderToDialogRight}px`);
            this.style.setProperty("--dialog-max-width", `${dialogMaxWidth}px`);
            break;
          }
          case "center" /* CENTER */: {
            const dialogCappedWidth = Math.min(devToolsWidth - DIALOG_PADDING_FROM_WINDOW, dialogWidth);
            let dialogLeft = Math.max(originCenterX - dialogCappedWidth * 0.5, devToolsLeft);
            dialogLeft = Math.min(dialogLeft, devToolsRight - dialogCappedWidth);
            this.style.setProperty("--dialog-left", `${dialogLeft}px`);
            this.#hitArea.x = originCenterX - hitAreaWidth * 0.5;
            this.style.setProperty("--dialog-max-width", `${devToolsWidth - DIALOG_PADDING_FROM_WINDOW}px`);
            break;
          }
          default:
            Platform.assertNever(
              this.#bestHorizontalAlignment,
              `Unknown alignment type: ${this.#bestHorizontalAlignment}`
            );
        }
        switch (this.#bestVerticalPosition) {
          case "top" /* TOP */: {
            this.style.setProperty("--dialog-top", "0");
            this.style.setProperty("--dialog-margin", "auto");
            this.style.setProperty("--dialog-margin-bottom", `${innerHeight - anchorTop}px`);
            this.#hitArea.y = anchorTop - CONNECTOR_HEIGHT;
            this.style.setProperty("--dialog-offset-y", `${DIALOG_ANIMATION_OFFSET}px`);
            this.style.setProperty(
              "--dialog-max-height",
              `${devToolsHeight - (innerHeight - anchorTop) - DIALOG_PADDING_FROM_WINDOW}px`
            );
            break;
          }
          case "bottom" /* BOTTOM */: {
            this.style.setProperty("--dialog-top", `${anchorBottom}px`);
            this.#hitArea.y = anchorTop;
            this.style.setProperty("--dialog-offset-y", `-${DIALOG_ANIMATION_OFFSET}px`);
            this.style.setProperty(
              "--dialog-max-height",
              `${devToolsHeight - (anchorBottom - devToolsTop) - DIALOG_PADDING_FROM_WINDOW}px`
            );
            break;
          }
          default:
            Platform.assertNever(this.#bestVerticalPosition, `Unknown position type: ${this.#bestVerticalPosition}`);
        }
        dialog2.close();
        dialog2.style.visibility = "";
      });
    });
  }
  async #showDialog() {
    if (!IS_DIALOG_SUPPORTED) {
      return;
    }
    if (this.#isPendingShowDialog || this.hasAttribute("open")) {
      return;
    }
    this.#isPendingShowDialog = true;
    this.#positionDialog();
    await RenderCoordinator.done();
    this.#isPendingShowDialog = false;
    const dialog2 = this.#getDialog();
    if (!dialog2.isConnected) {
      return;
    }
    if (!dialog2.hasAttribute("open")) {
      dialog2.showModal();
    }
    if (this.#props.dialogShownCallback) {
      await this.#props.dialogShownCallback();
    }
    this.#updateDialogBounds();
    document.body.addEventListener("keydown", this.#onKeyDownBound);
  }
  #handleScrollAttempt(event) {
    if (this.#mouseEventWasInDialogContent(event) || !this.#props.closeOnScroll || !this.#getDialog().hasAttribute("open")) {
      return;
    }
    this.#closeDialog();
    this.dispatchEvent(new ForcedDialogClose());
  }
  #onKeyDown(event) {
    if (!this.#getDialog().hasAttribute("open") || !this.#props.closeOnESC) {
      return;
    }
    if (event.key !== Platform.KeyboardUtilities.ESCAPE_KEY) {
      return;
    }
    event.stopPropagation();
    event.preventDefault();
    this.#closeDialog();
    this.dispatchEvent(new ForcedDialogClose());
  }
  #onCancel(event) {
    event.stopPropagation();
    event.preventDefault();
    if (!this.#getDialog().hasAttribute("open") || !this.#props.closeOnESC) {
      return;
    }
    this.dispatchEvent(new ForcedDialogClose());
  }
  #forceDialogCloseInDevToolsMutation() {
    if (!this.#dialog?.hasAttribute("open")) {
      return;
    }
    if (this.#devToolsBoundingElement === document.body) {
      return;
    }
    this.#closeDialog();
    this.dispatchEvent(new ForcedDialogClose());
  }
  #closeDialog() {
    if (this.#isPendingCloseDialog || !this.#getDialog().hasAttribute("open")) {
      return;
    }
    this.#isPendingCloseDialog = true;
    void RenderCoordinator.write(() => {
      this.#hitArea.width = 0;
      this.removeAttribute("open");
      this.#getDialog().close();
      this.#isPendingCloseDialog = false;
      document.body.removeEventListener("keydown", this.#onKeyDownBound);
    });
  }
  getDialogBounds() {
    return this.#dialogClientRect;
  }
  #renderHeaderRow() {
    if (!this.#props.dialogTitle && !this.#props.closeButton) {
      return null;
    }
    return html`
        <span class="dialog-header-text">${this.#props.dialogTitle}</span>
        ${this.#props.closeButton ? html`
          <devtools-button
            @click=${this.#closeDialog}
            .data=${{
      variant: Buttons.Button.Variant.TOOLBAR,
      iconName: "cross",
      title: i18nString(UIStrings.close),
      size: Buttons.Button.Size.SMALL
    }}
            jslog=${VisualLogging.close().track({ click: true })}
          ></devtools-button>
        ` : Lit.nothing}
    `;
  }
  #render() {
    if (!ComponentHelpers.ScheduledRender.isScheduledRender(this)) {
      throw new Error("Dialog render was not scheduled");
    }
    if (!IS_DIALOG_SUPPORTED) {
      Lit.render(
        // clang-format off
        html`
        <slot></slot>
      `,
        this.#shadow,
        { host: this }
      );
      return;
    }
    let dialogContent = Lit.nothing;
    if (this.#props.state === "expanded" /* EXPANDED */) {
      dialogContent = html`
    <div id="content">
          <div class="dialog-header">${this.#renderHeaderRow()}</div>
          <div class='dialog-content'>
            <slot></slot>
          </div>
    </div>
    `;
    }
    Lit.render(html`
      <style>${dialog_css_default}</style>
      <dialog @click=${this.#handlePointerEvent} @pointermove=${this.#handlePointerEvent} @cancel=${this.#onCancel} @animationend=${this.#animationEndedEvent}
              jslog=${VisualLogging.dialog(this.#props.jslogContext).track({ resize: true, keydown: "Escape" }).parent("mapped")}>
        ${dialogContent}
      </dialog>
    `, this.#shadow, { host: this });
    VisualLogging.setMappedParent(this.#getDialog(), this.parentElementOrShadowHost());
  }
  setBoundingElementForTesting(element) {
    this.#devToolsBoundingElement = element;
    this.#onStateChange();
  }
};
customElements.define("devtools-dialog", Dialog);
var PointerLeftDialogEvent = class _PointerLeftDialogEvent extends Event {
  static eventName = "pointerleftdialog";
  constructor() {
    super(_PointerLeftDialogEvent.eventName, { bubbles: true, composed: true });
  }
};
var ClickOutsideDialogEvent = class _ClickOutsideDialogEvent extends Event {
  static eventName = "clickoutsidedialog";
  constructor() {
    super(_ClickOutsideDialogEvent.eventName, { bubbles: true, composed: true });
  }
};
var AnimationEndedEvent = class _AnimationEndedEvent extends Event {
  static eventName = "animationended";
  constructor() {
    super(_AnimationEndedEvent.eventName, { bubbles: true, composed: true });
  }
};
var ForcedDialogClose = class _ForcedDialogClose extends Event {
  static eventName = "forceddialogclose";
  constructor() {
    super(_ForcedDialogClose.eventName, { bubbles: true, composed: true });
  }
};
var DialogVerticalPosition = /* @__PURE__ */ ((DialogVerticalPosition2) => {
  DialogVerticalPosition2["TOP"] = "top";
  DialogVerticalPosition2["BOTTOM"] = "bottom";
  DialogVerticalPosition2["AUTO"] = "auto";
  return DialogVerticalPosition2;
})(DialogVerticalPosition || {});
var DialogState = /* @__PURE__ */ ((DialogState2) => {
  DialogState2["EXPANDED"] = "expanded";
  DialogState2["COLLAPSED"] = "collapsed";
  DialogState2["DISABLED"] = "disabled";
  return DialogState2;
})(DialogState || {});
var DialogHorizontalAlignment = /* @__PURE__ */ ((DialogHorizontalAlignment2) => {
  DialogHorizontalAlignment2["LEFT"] = "left";
  DialogHorizontalAlignment2["RIGHT"] = "right";
  DialogHorizontalAlignment2["CENTER"] = "center";
  DialogHorizontalAlignment2["AUTO"] = "auto";
  return DialogHorizontalAlignment2;
})(DialogHorizontalAlignment || {});

// ../../front_end/ui/components/dialogs/ButtonDialog.ts
var { ref } = Directives;
var ButtonDialog = class extends HTMLElement {
  #shadow = this.attachShadow({ mode: "open" });
  #dialog = null;
  #showButton = null;
  #data = null;
  get open() {
    return Boolean(this.#dialog?.hasAttribute("open"));
  }
  get disabled() {
    return Boolean(this.#showButton?.disabled);
  }
  click() {
    this.#showButton?.click();
  }
  setBoundingElementForTesting(element) {
    if (!this.#dialog) {
      throw new Error("Dialog not found");
    }
    this.#dialog.setBoundingElementForTesting(element);
  }
  set data(data) {
    this.#data = data;
    void ComponentHelpers2.ScheduledRender.scheduleRender(this, this.#render);
  }
  #showDialog() {
    if (!this.#dialog) {
      throw new Error("Dialog not found");
    }
    if (this.#data?.state === "disabled" /* DISABLED */) {
      void this.#dialog.setDialogVisible(false);
    } else {
      void this.#dialog.setDialogVisible(true);
    }
    void ComponentHelpers2.ScheduledRender.scheduleRender(this, this.#render);
  }
  #closeDialog(evt) {
    if (!this.#dialog) {
      throw new Error("Dialog not found");
    }
    void this.#dialog.setDialogVisible(false);
    if (evt) {
      evt.stopImmediatePropagation();
    }
    void ComponentHelpers2.ScheduledRender.scheduleRender(this, this.#render);
  }
  set state(state) {
    if (this.#data) {
      this.#data.state = state;
      void ComponentHelpers2.ScheduledRender.scheduleRender(this, this.#render);
    }
  }
  #render() {
    if (!this.#data) {
      throw new Error("ButtonDialog.data is not set");
    }
    if (!ComponentHelpers2.ScheduledRender.isScheduledRender(this)) {
      throw new Error("Button dialog render was not scheduled");
    }
    render2(
      html2`
      <style>${buttonDialog_css_default}</style>
      <devtools-button
        @click=${this.#showDialog}
        ${ref((el) => {
        if (el instanceof HTMLElement) {
          this.#showButton = el;
        }
      })}
        .data=${{
        variant: this.#data.variant,
        iconName: this.#data.iconName,
        disabled: this.#data.disabled,
        title: this.#data.iconTitle,
        jslogContext: this.#data.jslogContext
      }}
      ></devtools-button>
      <devtools-dialog
        @clickoutsidedialog=${this.#closeDialog}
        .origin=${() => {
        if (!this.#showButton) {
          throw new Error("Button not found");
        }
        return this.#showButton;
      }}
        .position=${this.#data.position ?? "bottom" /* BOTTOM */}
        .horizontalAlignment=${this.#data.horizontalAlignment ?? "right" /* RIGHT */}
        .closeOnESC=${this.#data.closeOnESC ?? false}
        .closeOnScroll=${this.#data.closeOnScroll ?? false}
        .closeButton=${this.#data.closeButton ?? false}
        .dialogTitle=${this.#data.dialogTitle}
        .jslogContext=${this.#data.jslogContext ?? ""}
        .state=${this.#data.state ?? "expanded" /* EXPANDED */}
        ${ref((el) => {
        if (el instanceof HTMLElement) {
          this.#dialog = el;
        }
      })}
      >
        <slot></slot>
      </devtools-dialog>
      `,
      this.#shadow,
      { host: this }
    );
    if (this.#data.openOnRender) {
      this.#showDialog();
      this.#data.openOnRender = false;
    }
  }
};
customElements.define("devtools-button-dialog", ButtonDialog);

// ../../front_end/ui/components/dialogs/FreDialog.ts
var FreDialog_exports = {};
__export(FreDialog_exports, {
  FreDialog: () => FreDialog
});
import * as i18n3 from "../../../core/i18n/i18n.js";
import * as UI2 from "../../legacy/legacy.js";
import * as Lit2 from "../../lit/lit.js";
import * as Buttons2 from "../buttons/buttons.js";

// gen/front_end/ui/components/dialogs/freDialog.css.js
var freDialog_css_default = `/*
 * Copyright 2025 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .fre-disclaimer {
    display: flex;
    flex-direction: column;
    flex-grow: 1;
    max-height: 100%;
    box-sizing: border-box;
    width: var(--sys-size-33);
    padding: var(--sys-size-9);

    header {
      display: flex;
      flex-shrink: 0;
      gap: var(--sys-size-8);
      margin-bottom: var(--sys-size-6);
      align-items: center;

      h2 {
        margin: 0;
        color: var(--sys-color-on-surface);
        font: var(--sys-typescale-headline5);
      }

      .header-icon-container {
        background: linear-gradient(
          135deg,
          var(--sys-color-gradient-primary),
          var(--sys-color-gradient-tertiary)
        );
        border-radius: var(--sys-size-4);
        min-height: var(--sys-size-14);
        min-width: var(--sys-size-14);
        display: flex;
        align-items: center;
        justify-content: center;

        devtools-icon {
          width: var(--sys-size-9);
          height: var(--sys-size-9);
        }
      }
    }

    .reminder-container {
      min-height: 0;
      overflow-y: auto;
      border-radius: var(--sys-size-6);
      background-color: var(--sys-color-surface4);
      padding: var(--sys-size-9);

      h3 {
        color: var(--sys-color-on-surface);
        font: var(--sys-typescale-body4-medium);
        margin: 0;
      }

      .reminder-item {
        display: flex;
        flex-direction: row;
        align-items: center;
        gap: var(--sys-size-5);
        margin-top: var(--sys-size-6);
        font: var(--sys-typescale-body5-regular);

        devtools-icon.reminder-icon {
          flex-shrink: 0;
          width: var(--sys-size-8);
          height: var(--sys-size-8);
        }

        .link {
          color: var(--sys-color-primary);
          text-decoration-line: underline;
        }
      }
    }

    footer {
      display: flex;
      flex-shrink: 0;
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      margin-top: var(--sys-size-8);
      min-width: var(--sys-size-28);

      .right-buttons {
        display: flex;
        gap: var(--sys-size-5);
      }
    }
  }
}

/*# sourceURL=${import.meta.resolve("./freDialog.css")} */`;

// ../../front_end/ui/components/dialogs/FreDialog.ts
var { html: html3, Directives: { ifDefined } } = Lit2;
var UIStrings2 = {
  /**
   * @description Header text for the feature reminder dialog.
   */
  thingsToConsider: "Things to consider",
  /**
   * @description Text for the learn more button in the feature reminder dialog.
   */
  learnMore: "Learn more",
  /**
   * @description Text for the cancel button in the feature reminder dialog.
   */
  cancel: "Cancel",
  /**
   * @description Text for the got it button in the feature reminder dialog.
   */
  gotIt: "Got it"
};
var str_2 = i18n3.i18n.registerUIStrings("ui/components/dialogs/FreDialog.ts", UIStrings2);
var i18nString2 = i18n3.i18n.getLocalizedString.bind(void 0, str_2);
var FreDialog = class {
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
    closeOnLearnMore
  }) {
    const dialog2 = new UI2.Dialog.Dialog(jslogContext);
    if (ariaLabel) {
      dialog2.setAriaLabel(ariaLabel);
    }
    dialog2.contentElement.tabIndex = -1;
    const result = Promise.withResolvers();
    Lit2.render(html3`
      <style>
        ${freDialog_css_default}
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
          <h3>${i18nString2(UIStrings2.thingsToConsider)}</h3>
          ${reminderItems.map((reminderItem) => html3`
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
        dialog2.hide();
      }
      onLearnMoreClick();
    }}
            .jslogContext=${"fre-disclaimer.learn-more"}
            .variant=${Buttons2.Button.Variant.OUTLINED}
            .title=${learnMoreButtonAriaLabel ?? learnMoreButtonText ?? i18nString2(UIStrings2.learnMore)}
            aria-label=${ifDefined(learnMoreButtonAriaLabel)}>
            ${learnMoreButtonText ?? i18nString2(UIStrings2.learnMore)}
          </devtools-button>
          <div class="right-buttons">
            <devtools-button
              @click=${() => {
      result.resolve(false);
      dialog2.hide();
    }}
              .jslogContext=${"fre-disclaimer.cancel"}
              .variant=${Buttons2.Button.Variant.TONAL}>
              ${i18nString2(UIStrings2.cancel)}
            </devtools-button>
            <devtools-button
              @click=${() => {
      result.resolve(true);
      dialog2.hide();
    }}
              .jslogContext=${"fre-disclaimer.continue"}
              .variant=${Buttons2.Button.Variant.PRIMARY}>
              ${i18nString2(UIStrings2.gotIt)}
            </devtools-button>
          </div>
        </footer>
      </div>`, dialog2.contentElement);
    dialog2.setOutsideClickCallback((ev) => {
      ev.consume(true);
      dialog2.hide();
      result.resolve(false);
    });
    dialog2.setOnHideCallback(() => {
      result.resolve(false);
    });
    dialog2.setSizeBehavior(UI2.GlassPane.SizeBehavior.MEASURE_CONTENT);
    dialog2.setDimmed(true);
    dialog2.show();
    dialog2.contentElement.focus();
    return result.promise;
  }
  constructor() {
  }
};

// ../../front_end/ui/components/dialogs/ShortcutDialog.ts
var ShortcutDialog_exports = {};
__export(ShortcutDialog_exports, {
  ShortcutDialog: () => ShortcutDialog
});
import * as i18n5 from "../../../core/i18n/i18n.js";
import * as Buttons3 from "../buttons/buttons.js";
import * as ComponentHelpers3 from "../helpers/helpers.js";
import { html as html4, nothing as nothing2, render as render4 } from "../../lit/lit.js";

// gen/front_end/ui/components/dialogs/shortcutDialog.css.js
var shortcutDialog_css_default = `/*
 * Copyright 2023 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.keybinds-list {
  display: flex;
  flex-direction: column;
  /* overwrite default\\'margin\\' and \\'padding\\' for the <ul> element */
  margin: 0;
  padding: 0;
}

.keybinds-list-item {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-start;
  /* Default to 315px min-width on desktop, but on narrow viewports shrink to fit
   * within --dialog-max-width minus var(--sys-size-13) (16px left + 16px right dialog padding). */
  min-width: min(315px, calc(var(--dialog-max-width, 1000px) - var(--sys-size-13)));
  gap: var(--sys-size-4);
  border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
  padding: var(--sys-size-4) 0;

  &:last-of-type {
    border-bottom: unset;
  }

  .keybinds-list-title {
    display: flex;
    align-items: center;
    min-height: var(--sys-size-11); /* IMPORTANT: this has to be at least the same height as .keybinds-key to maintain text alignment */
    white-space: normal;
    overflow-wrap: break-word;
    flex: 1 1 120px;
  }
}

.row-container {
  display: flex;
  gap: var(--sys-size-5);
  align-items: center;
  flex-wrap: wrap;
  justify-content: flex-end;

  .keybinds-join-text, .footnote {
    color: var(--sys-color-on-surface-subtle);
  }

  .footnote {
    display: block;
    height: 15px;
  }
}

.shortcuts-for-actions {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: var(--sys-size-3);
  max-width: 100%;
}

.keybinds-key {
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  padding: var(--sys-size-4);
  min-width: var(--sys-size-11);
  height: var(--sys-size-11);
  font: var(--sys-typescale-body5-medium);
  white-space: nowrap;
  border-radius: var(--sys-shape-corner-small);
  background: var(--sys-color-base-container);
}

/*# sourceURL=${import.meta.resolve("./shortcutDialog.css")} */`;

// ../../front_end/ui/components/dialogs/ShortcutDialog.ts
var UIStrings3 = {
  /**
   * @description Title of the question mark button for the shortcuts dialog.
   */
  showShortcutTitle: "Show shortcuts",
  /**
   * @description Title of the keyboard shortcuts help menu.
   */
  dialogTitle: "Keyboard shortcuts"
};
var str_3 = i18n5.i18n.registerUIStrings("ui/components/dialogs/ShortcutDialog.ts", UIStrings3);
var i18nString3 = i18n5.i18n.getLocalizedString.bind(void 0, str_3);
var ShortcutDialog = class extends HTMLElement {
  #shadow = this.attachShadow({ mode: "open" });
  #shortcuts = [];
  #openOnRender = false;
  #disabled = false;
  #customTitle;
  #prependedElement = null;
  get data() {
    return {
      shortcuts: this.#shortcuts,
      open: this.#openOnRender,
      disabled: this.#disabled,
      customTitle: this.#customTitle
    };
  }
  set data(data) {
    this.#shortcuts = data.shortcuts;
    if (data.open) {
      this.#openOnRender = data.open;
    }
    this.#disabled = Boolean(data.disabled);
    if (data.customTitle) {
      this.#customTitle = data.customTitle;
    }
    void ComponentHelpers3.ScheduledRender.scheduleRender(this, this.#render);
  }
  prependElement(element) {
    this.#prependedElement = element;
  }
  #renderRow(row) {
    if (!Array.isArray(row)) {
      return html4`<span class="footnote">${row.footnote}</span>`;
    }
    return html4`${row.map((part) => {
      if ("key" in part) {
        return html4`<span class="keybinds-key">${part.key}</span>`;
      }
      return html4`<span class="keybinds-join-text">${part.joinText}</span>`;
    })}
    `;
  }
  #render() {
    if (!ComponentHelpers3.ScheduledRender.isScheduledRender(this)) {
      throw new Error("Shortcut dialog render was not scheduled");
    }
    const openOnRender = this.#openOnRender;
    this.#openOnRender = false;
    render4(
      html4`
      <style>${shortcutDialog_css_default}</style>
      <devtools-button-dialog .data=${{
        openOnRender,
        disabled: this.#disabled,
        closeButton: true,
        dialogTitle: this.#customTitle ?? i18nString3(UIStrings3.dialogTitle),
        variant: Buttons3.Button.Variant.TOOLBAR,
        iconName: "help",
        iconTitle: i18nString3(UIStrings3.showShortcutTitle),
        horizontalAlignment: "auto" /* AUTO */
      }}>
        <slot></slot>
        <ul class="keybinds-list">
          ${this.#prependedElement ? html4`${this.#prependedElement}` : nothing2}
          ${this.#shortcuts.map(
        (shortcut) => html4`
              <li class="keybinds-list-item">
                <div class="keybinds-list-title">${shortcut.title}</div>
                <div class="shortcuts-for-actions">
                  ${shortcut.rows.map((row) => {
          return html4`<div class="row-container">${this.#renderRow(row)}</div>
                  `;
        })}
                </div>
              </li>`
      )}
        </ul>
      </devtools-button-dialog>
      `,
      this.#shadow,
      { host: this }
    );
  }
};
customElements.define("devtools-shortcut-dialog", ShortcutDialog);

// ../../front_end/ui/components/dialogs/TypeToAllowDialog.ts
var TypeToAllowDialog_exports = {};
__export(TypeToAllowDialog_exports, {
  TypeToAllowDialog: () => TypeToAllowDialog
});
import * as Host from "../../../core/host/host.js";
import * as i18n7 from "../../../core/i18n/i18n.js";
import * as Buttons4 from "../buttons/buttons.js";
import * as UI3 from "../../legacy/legacy.js";
import * as Geometry from "../../geometry/geometry.js";
import * as Lit3 from "../../lit/lit.js";
import * as VisualLogging2 from "../../visual_logging/visual_logging.js";

// gen/front_end/ui/components/dialogs/typeToAllowDialog.css.js
var typeToAllowDialog_css_default = `/*
 * Copyright 2025 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.type-to-allow-dialog {
  width: 100%;

  .header {
    display: flex;
    justify-content: space-between;
    font: var(--sys-typescale-body2-medium);
    margin: var(--sys-size-5) var(--sys-size-5) var(--sys-size-5) var(--sys-size-8);
  }

  .title {
    padding-top: var(--sys-size-3);
  }

  .dialog-close-button {
    margin: var(--sys-size-3);
    z-index: 1;
  }

  .message,
  .text-input {
    margin: 0 var(--sys-size-8);
  }

  .text-input {
    margin-top: var(--sys-size-5);
  }

  .button {
    text-align: right;
    margin: var(--sys-size-6) var(--sys-size-8) var(--sys-size-8) var(--sys-size-8);
    gap: var(--sys-size-5);
    display: flex;
    flex-direction: row-reverse;
    justify-content: flex-start;
  }
}

/*# sourceURL=${import.meta.resolve("./typeToAllowDialog.css")} */`;

// ../../front_end/ui/components/dialogs/TypeToAllowDialog.ts
var { html: html5, Directives: { ref: ref2 } } = Lit3;
var UIStrings4 = {
  /**
   * @description Text for the cancel button in the dialog.
   */
  cancel: "Cancel",
  /**
   * @description Text for the allow button in the "type to allow" dialog.
   */
  allow: "Allow"
};
var str_4 = i18n7.i18n.registerUIStrings("ui/components/dialogs/TypeToAllowDialog.ts", UIStrings4);
var i18nString4 = i18n7.i18n.getLocalizedString.bind(void 0, str_4);
var DEFAULT_VIEW = (input, _output, target) => {
  Lit3.render(html5`
    <div class="type-to-allow-dialog">
      <div class="header">
        <div class="title">${input.header}</div>
        <dt-close-button
          class="dialog-close-button"
          ${ref2((el) => {
    if (el instanceof UI3.UIUtils.DevToolsCloseButton) {
      el.setTabbable(true);
      el.setSize(Buttons4.Button.Size.SMALL);
    }
  })}
          @click=${input.onClose}
        ></dt-close-button>
      </div>
      <div class="message">${input.message}</div>
      <input
        class="harmony-input text-input"
        type="text"
        placeholder=${input.inputPlaceholder}
        jslog=${VisualLogging2.textField().track({ keydown: "ArrowUp|ArrowDown|PageUp|PageDown|Enter|Tab", change: true }).context(input.inputJslogContext)}
        @input=${(e) => input.onInput(e.target.value)}
        @paste=${(e) => e.preventDefault()}
        @drop=${(e) => e.preventDefault()}
      >
      <div class="button">
        <devtools-button
          .variant=${Buttons4.Button.Variant.PRIMARY}
          .jslogContext=${"confirm"}
          .disabled=${input.allowDisabled}
          @click=${input.onAllow}
        >${i18nString4(UIStrings4.allow)}</devtools-button>
        <devtools-button
          .variant=${Buttons4.Button.Variant.OUTLINED}
          .jslogContext=${"cancel"}
          @click=${input.onCancel}
        >${i18nString4(UIStrings4.cancel)}</devtools-button>
      </div>
    </div>
  `, target);
};
var TypeToAllowDialog = class _TypeToAllowDialog {
  static #QUOTE_PAIRS = [
    ['"', '"'],
    ["'", "'"],
    ["\u201C", "\u201D"],
    ["\u201D", "\u201D"],
    ["\u2018", "\u2019"],
    ["\u2018", "'"],
    ["\u201E", "\u201C"],
    ["\u201E", "\u201D"],
    ["\xAB", "\xBB"],
    ["\xBB", "\xAB"],
    ["\u300C", "\u300D"]
  ];
  /**
   * Returns true if `input` matches `phrase`, optionally wrapped in matching
   * quote characters from any supported locale's quote style.
   */
  static matchesPhrase(input, phrase) {
    if (phrase.length === 0) {
      return false;
    }
    const trimmed = input.trim();
    if (trimmed === phrase) {
      return true;
    }
    for (const [open, close2] of _TypeToAllowDialog.#QUOTE_PAIRS) {
      if (trimmed.length >= open.length + close2.length && trimmed.startsWith(open) && trimmed.endsWith(close2)) {
        const inner = trimmed.slice(open.length, trimmed.length - close2.length).trim();
        if (inner === phrase) {
          return true;
        }
      }
    }
    return false;
  }
  static async show(options, view = DEFAULT_VIEW) {
    const dialog2 = new UI3.Dialog.Dialog(options.jslogContext.dialog);
    dialog2.setMaxContentSize(new Geometry.Size(504, 340));
    dialog2.setSizeBehavior(UI3.GlassPane.SizeBehavior.SET_EXACT_WIDTH_MAX_HEIGHT);
    dialog2.setDimmed(true);
    const shadowRoot = UI3.UIUtils.createShadowRootWithCoreStyles(dialog2.contentElement, { cssFile: typeToAllowDialog_css_default });
    const result = await new Promise((resolve) => {
      let currentValue = "";
      const update = () => {
        view(
          {
            header: options.header,
            message: options.message,
            inputPlaceholder: options.inputPlaceholder,
            inputJslogContext: options.jslogContext.input,
            allowDisabled: !Boolean(currentValue),
            onInput: (value) => {
              currentValue = value;
              update();
            },
            onClose: (event) => {
              dialog2.hide();
              event.consume(true);
              resolve(false);
            },
            onAllow: () => {
              resolve(_TypeToAllowDialog.matchesPhrase(currentValue, options.typePhrase));
            },
            onCancel: () => {
              resolve(false);
            }
          },
          void 0,
          shadowRoot
        );
      };
      update();
      dialog2.setOutsideClickCallback((event) => {
        event.consume();
        resolve(false);
      });
      dialog2.show();
      Host.userMetrics.actionTaken(Host.UserMetrics.Action.SelfXssWarningDialogShown);
    });
    dialog2.hide();
    return result;
  }
};
export {
  ButtonDialog_exports as ButtonDialog,
  Dialog_exports as Dialog,
  FreDialog_exports as FreDialog,
  ShortcutDialog_exports as ShortcutDialog,
  TypeToAllowDialog_exports as TypeToAllowDialog
};
//# sourceMappingURL=dialogs.js.map

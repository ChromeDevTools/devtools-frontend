// Copyright 2012 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

/* eslint-disable @devtools/no-imperative-dom-api */

import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import {type LitTemplate, nothing, render} from '../../ui/lit/lit.js';
import * as Buttons from '../components/buttons/buttons.js';
import * as VisualLogging from '../visual_logging/visual_logging.js';

import * as ARIAUtils from './ARIAUtils.js';
import dialogStyles from './dialog.css.js';
import {GlassPane, PointerEventsBehavior, SizeBehavior} from './GlassPane.js';
import {InspectorView} from './InspectorView.js';
import {KeyboardShortcut, Keys} from './KeyboardShortcut.js';
import type {SplitWidget} from './SplitWidget.js';
import {Widget, WidgetFocusRestorer} from './Widget.js';

const UIStrings = {
  /**
   * @description Tooltip text and accessible label for the close button in a dialog.
   */
  close: 'Close',
} as const;
const str_ = i18n.i18n.registerUIStrings('ui/legacy/Dialog.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);

const DialogBase: Common.ObjectWrapper.EventMixin<EventTypes, typeof GlassPane> = Common.ObjectWrapper.eventMixin(
    GlassPane,
);

export class Dialog extends DialogBase {
  private tabIndexBehavior = OutsideTabIndexBehavior.DISABLE_ALL_OUTSIDE_TAB_INDEX;
  private tabIndexMap = new Map<HTMLElement, number>();
  private focusRestorer: WidgetFocusRestorer|null = null;
  private closeOnEscape = true;
  private targetDocument: Document|null = null;
  private readonly targetDocumentKeyDownHandler: (event: KeyboardEvent) => void;
  private escapeKeyCallback: ((arg0: KeyboardEvent) => void)|null = null;

  constructor(jslogContext?: string) {
    super();
    this.registerRequiredCSS(dialogStyles);
    this.contentElement.tabIndex = 0;
    this.contentElement.addEventListener('focus', () => this.widget().focus(), false);
    if (jslogContext) {
      this.jslogContext = jslogContext;
    }
    this.setPointerEventsBehavior(PointerEventsBehavior.BLOCKED_BY_GLASS_PANE);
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

  set jslogContext(jslogContext: string) {
    if (jslogContext) {
      this.contentElement.setAttribute('jslog', `${VisualLogging.dialog(jslogContext).track({resize: true})}`);
    } else {
      this.contentElement.removeAttribute('jslog');
    }
  }

  static hasInstance(): boolean {
    return Dialog.dialogs.length > 0;
  }

  /**
   * If there is only one dialog, returns that.
   * If there are stacked dialogs, returns the topmost one.
   */
  static getInstance(): Dialog|null {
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
  override show(where?: Document|Element, stack?: boolean): void {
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

  override hide(): void {
    if (this.focusRestorer) {
      this.focusRestorer.restore();
    }
    super.hide();

    if (this.targetDocument) {
      this.targetDocument.removeEventListener('keydown', this.targetDocumentKeyDownHandler, true);
    }
    this.restoreTabIndexOnElements();
    this.dispatchEventToListeners(Events.HIDDEN);
    const index = Dialog.dialogs.indexOf(this);
    if (index !== -1) {
      Dialog.dialogs.splice(index, 1);
    }
  }

  setAriaLabel(label: string): void {
    ARIAUtils.setLabel(this.contentElement, label);
  }

  setCloseOnEscape(close: boolean): void {
    this.closeOnEscape = close;
  }

  setEscapeKeyCallback(callback: (arg0: KeyboardEvent) => void): void {
    this.escapeKeyCallback = callback;
  }

  addCloseButton(): void {
    const button = new Buttons.Button.Button();
    button.data = {
      variant: Buttons.Button.Variant.ICON,
      iconName: 'cross',
      accessibleLabel: i18nString(UIStrings.close),
      jslogContext: 'dialog-close',
      title: i18nString(UIStrings.close),
    };
    button.classList.add('dialog-close-button');
    button.addEventListener('click', this.hide.bind(this));
    this.contentElement.appendChild(button);
  }

  setOutsideTabIndexBehavior(tabIndexBehavior: OutsideTabIndexBehavior): void {
    this.tabIndexBehavior = tabIndexBehavior;
  }

  private disableTabIndexOnElements(document: Document): void {
    if (this.tabIndexBehavior === OutsideTabIndexBehavior.PRESERVE_TAB_INDEX) {
      return;
    }

    let exclusionSet: Set<HTMLElement>|(Set<HTMLElement>| null) = (null as Set<HTMLElement>| null);
    if (this.tabIndexBehavior === OutsideTabIndexBehavior.PRESERVE_MAIN_VIEW_TAB_INDEX) {
      exclusionSet = this.getMainWidgetTabIndexElements(InspectorView.instance().ownerSplit());
    }

    this.tabIndexMap.clear();
    let node: (Node|null)|Document = document;
    for (; node; node = node.traverseNextNode(document)) {
      if (node instanceof HTMLElement) {
        const element = (node);
        const tabIndex = element.tabIndex;
        if (!exclusionSet?.has(element)) {
          if (tabIndex >= 0) {
            this.tabIndexMap.set(element, tabIndex);
            element.tabIndex = -1;
          } else if (element.hasAttribute('contenteditable')) {
            this.tabIndexMap.set(element, element.hasAttribute('tabindex') ? tabIndex : 0);
            element.tabIndex = -1;
          }
        }
      }
    }
  }

  private getMainWidgetTabIndexElements(splitWidget: SplitWidget|null): Set<HTMLElement> {
    const elementSet = new Set<HTMLElement>();
    if (!splitWidget) {
      return elementSet;
    }

    const mainWidget = splitWidget.mainWidget();
    if (!mainWidget?.element) {
      return elementSet;
    }

    let node: Node|null = mainWidget.element;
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

  private restoreTabIndexOnElements(): void {
    for (const element of this.tabIndexMap.keys()) {
      element.tabIndex = (this.tabIndexMap.get(element) as number);
    }
    this.tabIndexMap.clear();
  }

  private onKeyDown(event: KeyboardEvent): void {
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

  private static dialogs: Dialog[] = [];
}

export const enum Events {
  HIDDEN = 'hidden',
}

export interface EventTypes {
  [Events.HIDDEN]: void;
}

export const enum OutsideTabIndexBehavior {
  DISABLE_ALL_OUTSIDE_TAB_INDEX = 'DisableAllTabIndex',
  PRESERVE_MAIN_VIEW_TAB_INDEX = 'PreserveMainViewTabIndex',
  PRESERVE_TAB_INDEX = 'PreserveTabIndex',
}

const DialogWidgetBase: Common.ObjectWrapper.EventMixin<EventTypes, typeof Widget> = Common.ObjectWrapper.eventMixin(
    Widget,
);

export class DialogWidget extends DialogWidgetBase {
  #open = false;
  #jslogContext = '';
  #dialogStack = false;
  #content: LitTemplate = nothing;
  readonly #dialog = new Dialog();

  constructor(element?: HTMLElement) {
    super(element);
    this.#dialog.setSizeBehavior(SizeBehavior.MEASURE_CONTENT);
    this.#dialog.contentElement.tabIndex = -1;
    this.#dialog.addEventListener(Events.HIDDEN, () => {
      this.#open = false;
      this.dispatchEventToListeners(Events.HIDDEN);
    });
  }

  get open(): boolean {
    return this.#open;
  }

  set open(open: boolean) {
    if (this.#open !== open) {
      this.#open = open;
      this.requestUpdate();
    }
  }

  get dialogStack(): boolean {
    return this.#dialogStack;
  }

  set dialogStack(dialogStack: boolean) {
    if (this.#dialogStack !== dialogStack) {
      this.#dialogStack = dialogStack;
      this.requestUpdate();
    }
  }
  get content(): LitTemplate {
    return this.#content;
  }

  set content(content: LitTemplate) {
    this.#content = content;
    this.requestUpdate();
  }

  get jslogContext(): string {
    return this.#jslogContext;
  }

  set jslogContext(jslogContext: string) {
    if (this.#jslogContext !== jslogContext) {
      this.#jslogContext = jslogContext;
      this.#dialog.jslogContext = jslogContext;
      this.requestUpdate();
    }
  }

  override wasShown(): void {
    super.wasShown();
    this.requestUpdate();
  }

  override willHide(): void {
    super.willHide();
    this.#dialog.hide();
  }

  override onDetach(): void {
    super.onDetach();
    this.#dialog.hide();
  }

  override performUpdate(): void {
    if (this.open) {
      // eslint-disable-next-line @devtools/no-lit-render-outside-of-view
      render(this.#content ?? nothing, this.#dialog.contentElement);
      if (this.#dialog.isHidden()) {
        this.#dialog.show(this.contentElement.ownerDocument, this.#dialogStack);
        this.#dialog.contentElement.focus();
      } else {
        this.#dialog.positionContent();
      }
    } else if (this.#dialog.isShowing()) {
      this.#dialog.hide();
    }
  }
}

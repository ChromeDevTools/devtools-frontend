// Copyright 2021 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
/* eslint-disable @devtools/no-imperative-dom-api */

/*
 * Copyright (C) 2011 Google Inc.  All rights reserved.
 * Copyright (C) 2006, 2007, 2008 Apple Inc.  All rights reserved.
 * Copyright (C) 2007 Matt Lilek (pewtermoose@gmail.com).
 * Copyright (C) 2009 Joseph Pecoraro
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions
 * are met:
 *
 * 1.  Redistributions of source code must retain the above copyright
 *     notice, this list of conditions and the following disclaimer.
 * 2.  Redistributions in binary form must reproduce the above copyright
 *     notice, this list of conditions and the following disclaimer in the
 *     documentation and/or other materials provided with the distribution.
 * 3.  Neither the name of Apple Computer, Inc. ("Apple") nor the names of
 *     its contributors may be used to endorse or promote products derived
 *     from this software without specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY APPLE AND ITS CONTRIBUTORS "AS IS" AND ANY
 * EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
 * WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL APPLE OR ITS CONTRIBUTORS BE LIABLE FOR ANY
 * DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES
 * (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
 * LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND
 * ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
 * (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF
 * THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */

import './Toolbar.js';

import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import type * as StackTrace from '../../models/stack_trace/stack_trace.js';
import * as Buttons from '../components/buttons/buttons.js';
import * as Geometry from '../geometry/geometry.js';
import {Icon, type IconData} from '../kit/kit.js';
import * as Lit from '../lit/lit.js';
import * as VisualLogging from '../visual_logging/visual_logging.js';

import * as ActionRegistration from './ActionRegistration.js';
import {ActionRegistry} from './ActionRegistry.js';
import * as ARIAUtils from './ARIAUtils.js';
import checkboxTextLabelStyles from './checkboxTextLabel.css.js';
import confirmDialogStyles from './confirmDialog.css.js';
import {Dialog} from './Dialog.js';
import {appendStyle, deepActiveElement, rangeOfWord} from './DOMUtilities.js';
import {GlassPane, PointerEventsBehavior, SizeBehavior} from './GlassPane.js';
import inspectorCommonStyles from './inspectorCommon.css.js';
import {InspectorView} from './InspectorView.js';
import {KeyboardShortcut} from './KeyboardShortcut.js';
import smallBubbleStyles from './smallBubble.css.js';
import {Tooltip} from './Tooltip.js';
import * as WidgetUtils from './Widget.js';
import {Widget} from './Widget.js';

declare global {
  interface HTMLElementTagNameMap {
    'devtools-checkbox': CheckboxLabel;
    'dt-close-button': DevToolsCloseButton;
    'dt-icon-label': DevToolsIconLabel;
    'dt-small-bubble': DevToolsSmallBubble;
  }
}
const Directives: typeof Lit.Directives = Lit.Directives;
const html: typeof Lit.html = Lit.html;
const render: typeof Lit.render = Lit.render;

const UIStrings = {
  /**
   * @description Context menu item to open a link in a new tab.
   */
  openInNewTab: 'Open in new tab',
  /**
   * @description Context menu item to copy a link address.
   */
  copyLinkAddress: 'Copy link address',
  /**
   * @description Context menu item to copy a file name.
   */
  copyFileName: 'Copy file name',
  /**
   * @description Warning message shown when attempting to start a profiler while another is already active.
   */
  anotherProfilerIsAlreadyActive: 'Another profiler is already active',
  /**
   * @description Label for a resolved promise in asynchronous call stacks.
   */
  promiseResolvedAsync: 'Promise resolved (async)',
  /**
   * @description Label for a rejected promise in asynchronous call stacks.
   */
  promiseRejectedAsync: 'Promise rejected (async)',
  /**
   * @description Title for a group of asynchronous function calls in the call stack.
   */
  asyncCall: 'Async call',
  /**
   * @description Fallback name for anonymous functions in the call stack.
   */
  anonymous: '(anonymous)',
  /**
   * @description Tooltip text and accessible label for a close button.
   */
  close: 'Close',
  /**
   * @description Button text for confirming an action in a dialog.
   */
  ok: 'OK',
  /**
   * @description Button text for canceling an action in a dialog.
   */
  cancel: 'Cancel',
  /**
   * @description Text for a badge highlighting a new feature next to menu items.
   */
  new: 'NEW',
} as const;
const str_ = i18n.i18n.registerUIStrings('ui/legacy/UIUtils.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);

export function installDragHandle(
    element: Element, elementDragStart: ((arg0: MouseEvent) => boolean)|null, elementDrag: (arg0: MouseEvent) => void,
    elementDragEnd: ((arg0: MouseEvent) => void)|null, cursor: string|null, hoverCursor?: string|null,
    startDelay?: number, mouseDownPreventDefault = true): void {
  function onMouseDown(event: Event): void {
    const dragHandler = new DragHandler();
    const dragStart = (): void => dragHandler.elementDragStart(element, elementDragStart, elementDrag, elementDragEnd,
                                                               cursor, event, mouseDownPreventDefault);
    if (startDelay) {
      startTimer = window.setTimeout(dragStart, startDelay);
    } else {
      dragStart();
    }
  }

  function onMouseUp(): void {
    if (startTimer) {
      window.clearTimeout(startTimer);
    }
    startTimer = null;
  }

  let startTimer: number|null;
  element.addEventListener('pointerdown', onMouseDown, false);
  if (startDelay) {
    element.addEventListener('pointerup', onMouseUp, false);
  }
  if (hoverCursor !== null) {
    (element as HTMLElement).style.cursor = hoverCursor || cursor || '';
  }
}

export function elementDragStart(targetElement: Element, elementDragStart: ((arg0: MouseEvent) => boolean)|null,
                                 elementDrag: (arg0: MouseEvent) => void,
                                 elementDragEnd: ((arg0: MouseEvent) => void)|null, cursor: string|null,
                                 event: Event): void {
  const dragHandler = new DragHandler();
  dragHandler.elementDragStart(targetElement, elementDragStart, elementDrag, elementDragEnd, cursor, event);
}

class DragHandler {
  private glassPaneInUse?: boolean;
  private elementDraggingEventListener?: ((arg0: MouseEvent) => void|boolean);
  private elementEndDraggingEventListener?: ((arg0: MouseEvent) => void)|null;
  private dragEventsTargetDocument?: Document;
  private dragEventsTargetDocumentTop?: Document;
  private restoreCursorAfterDrag?: (() => void);

  constructor() {
    this.elementDragMove = this.elementDragMove.bind(this);
    this.elementDragEnd = this.elementDragEnd.bind(this);
    this.mouseOutWhileDragging = this.mouseOutWhileDragging.bind(this);
  }

  private createGlassPane(): void {
    this.glassPaneInUse = true;
    if (!DragHandler.glassPaneUsageCount++) {
      DragHandler.glassPane = new GlassPane();
      DragHandler.glassPane.setPointerEventsBehavior(PointerEventsBehavior.BLOCKED_BY_GLASS_PANE);
      if (DragHandler.documentForMouseOut) {
        DragHandler.glassPane.show(DragHandler.documentForMouseOut);
      }
    }
  }

  private disposeGlassPane(): void {
    if (!this.glassPaneInUse) {
      return;
    }
    this.glassPaneInUse = false;
    if (--DragHandler.glassPaneUsageCount) {
      return;
    }
    if (DragHandler.glassPane) {
      DragHandler.glassPane.hide();
      DragHandler.glassPane = null;
    }
    DragHandler.documentForMouseOut = null;
    DragHandler.rootForMouseOut = null;
  }

  elementDragStart(targetElement: Element, elementDragStart: ((arg0: MouseEvent) => boolean)|null,
                   elementDrag: (arg0: MouseEvent) => void|boolean, elementDragEnd: ((arg0: MouseEvent) => void)|null,
                   cursor: string|null, ev: Event, preventDefault = true): void {
    const event = (ev as MouseEvent);
    // Only drag upon left button. Right will likely cause a context menu. So will ctrl-click on mac.
    if (event.button || (Host.Platform.isMac() && event.ctrlKey)) {
      return;
    }

    if (this.elementDraggingEventListener) {
      return;
    }

    if (elementDragStart && !elementDragStart((event))) {
      return;
    }

    const targetDocument = (event.target instanceof Node && event.target.ownerDocument) as Document;
    this.elementDraggingEventListener = elementDrag;
    this.elementEndDraggingEventListener = elementDragEnd;
    console.assert((DragHandler.documentForMouseOut || targetDocument) === targetDocument,
                   'Dragging on multiple documents.');
    DragHandler.documentForMouseOut = targetDocument;
    DragHandler.rootForMouseOut = event.target instanceof Node && event.target.getRootNode() || null;
    this.dragEventsTargetDocument = targetDocument;
    try {
      if (targetDocument.defaultView && targetDocument.defaultView.top) {
        this.dragEventsTargetDocumentTop = targetDocument.defaultView.top.document;
      }
    } catch {
      this.dragEventsTargetDocumentTop = this.dragEventsTargetDocument;
    }

    targetDocument.addEventListener('pointermove', this.elementDragMove, true);
    targetDocument.addEventListener('pointerup', this.elementDragEnd, true);
    DragHandler.rootForMouseOut?.addEventListener('pointerout', this.mouseOutWhileDragging, {capture: true});
    if (this.dragEventsTargetDocumentTop && targetDocument !== this.dragEventsTargetDocumentTop) {
      this.dragEventsTargetDocumentTop.addEventListener('pointerup', this.elementDragEnd, true);
    }

    const targetHtmlElement = (targetElement as HTMLElement);
    if (typeof cursor === 'string') {
      this.restoreCursorAfterDrag = restoreCursor.bind(this, targetHtmlElement.style.cursor);
      targetHtmlElement.style.cursor = cursor;
      targetDocument.body.style.cursor = cursor;
    }
    function restoreCursor(this: DragHandler, oldCursor: string): void {
      targetDocument.body.style.removeProperty('cursor');
      targetHtmlElement.style.cursor = oldCursor;
      this.restoreCursorAfterDrag = undefined;
    }

    if (preventDefault) {
      event.preventDefault();
    }
  }

  private mouseOutWhileDragging(): void {
    this.unregisterMouseOutWhileDragging();
    this.createGlassPane();
  }

  private unregisterMouseOutWhileDragging(): void {
    if (!DragHandler.rootForMouseOut) {
      return;
    }
    DragHandler.rootForMouseOut.removeEventListener('pointerout', this.mouseOutWhileDragging, {capture: true});
  }

  private unregisterDragEvents(): void {
    if (!this.dragEventsTargetDocument) {
      return;
    }
    this.dragEventsTargetDocument.removeEventListener('pointermove', this.elementDragMove, true);
    this.dragEventsTargetDocument.removeEventListener('pointerup', this.elementDragEnd, true);
    if (this.dragEventsTargetDocumentTop && this.dragEventsTargetDocument !== this.dragEventsTargetDocumentTop) {
      this.dragEventsTargetDocumentTop.removeEventListener('pointerup', this.elementDragEnd, true);
    }
    delete this.dragEventsTargetDocument;
    delete this.dragEventsTargetDocumentTop;
  }

  private elementDragMove(event: MouseEvent): void {
    if (event.buttons !== 1) {
      this.elementDragEnd(event);
      return;
    }
    if (this.elementDraggingEventListener?.(event)) {
      this.cancelDragEvents(event);
    }
  }

  private cancelDragEvents(_event: Event): void {
    this.unregisterDragEvents();
    this.unregisterMouseOutWhileDragging();

    if (this.restoreCursorAfterDrag) {
      this.restoreCursorAfterDrag();
    }

    this.disposeGlassPane();

    delete this.elementDraggingEventListener;
    delete this.elementEndDraggingEventListener;
  }

  private elementDragEnd(event: Event): void {
    const elementDragEnd = this.elementEndDraggingEventListener;
    this.cancelDragEvents((event as MouseEvent));
    event.preventDefault();
    if (elementDragEnd) {
      elementDragEnd((event as MouseEvent));
    }
  }

  private static glassPaneUsageCount = 0;
  private static glassPane: GlassPane|null = null;
  private static documentForMouseOut: Document|null = null;
  private static rootForMouseOut: Node|null = null;
}

export function isBeingEdited(node?: Node|null): boolean {
  if (!node || node.nodeType !== Node.ELEMENT_NODE) {
    return false;
  }
  const element = (node as Element);
  if (element.classList.contains('text-prompt') || element.nodeName === 'INPUT' || element.nodeName === 'TEXTAREA') {
    return true;
  }

  if (!elementsBeingEdited.size) {
    return false;
  }

  let currentElement: (Element|null)|Element = element;
  while (currentElement) {
    if (elementsBeingEdited.has(currentElement)) {
      return true;
    }
    currentElement = currentElement.parentElementOrShadowHost();
  }
  return false;
}

export function isEditing(): boolean {
  if (elementsBeingEdited.size) {
    return true;
  }

  const focused = deepActiveElement(document);
  if (!focused) {
    return false;
  }
  return focused.classList.contains('text-prompt') || focused.nodeName === 'INPUT' || focused.nodeName === 'TEXTAREA' ||
      ((focused as HTMLElement).contentEditable === 'true' ||
       (focused as HTMLElement).contentEditable === 'plaintext-only');
}

export function markBeingEdited(element: Element, value: boolean): boolean {
  if (value) {
    if (elementsBeingEdited.has(element)) {
      return false;
    }
    element.classList.add('being-edited');
    elementsBeingEdited.add(element);
  } else {
    if (!elementsBeingEdited.has(element)) {
      return false;
    }
    element.classList.remove('being-edited');
    elementsBeingEdited.delete(element);
  }
  return true;
}

export function resetElementsBeingEditedForTest(): void {
  elementsBeingEdited.clear();
}

const elementsBeingEdited = new Set<Element>();

// Avoids Infinity, NaN, and scientific notation (e.g. 1e20), see crbug.com/81165.
const numberRegex = /^(-?(?:\d+(?:\.\d+)?|\.\d+))$/;

export const StyleValueDelimiters = ' \xA0\t\n"\':;,/()';

export function getValueModificationDirection(event: Event): string|null {
  let direction: 'Up'|'Down'|null = null;
  if (event instanceof WheelEvent) {
    // When shift is pressed while spinning mousewheel, delta comes as wheelDeltaX.
    if (event.deltaY < 0 || event.deltaX < 0) {
      direction = 'Up';
    } else if (event.deltaY > 0 || event.deltaX > 0) {
      direction = 'Down';
    }
  } else if (event instanceof MouseEvent) {
    if (event.movementX < 0) {
      direction = 'Down';
    } else if (event.movementX > 0) {
      direction = 'Up';
    }
  } else if (event instanceof KeyboardEvent) {
    if (event.key === 'ArrowUp' || event.key === 'PageUp') {
      direction = 'Up';
    } else if (event.key === 'ArrowDown' || event.key === 'PageDown') {
      direction = 'Down';
    }
  }

  return direction;
}

function modifiedHexValue(hexString: string, event: Event): string|null {
  const direction = getValueModificationDirection(event);
  if (!direction) {
    return null;
  }

  const mouseEvent = (event as MouseEvent);
  const number = parseInt(hexString, 16);
  if (isNaN(number) || !isFinite(number)) {
    return null;
  }

  const hexStrLen = hexString.length;
  const channelLen = hexStrLen / 3;

  // Colors are either rgb or rrggbb.
  if (channelLen !== 1 && channelLen !== 2) {
    return null;
  }

  // Precision modifier keys work with both mousewheel and up/down keys.
  // When ctrl is pressed, increase R by 1.
  // When shift is pressed, increase G by 1.
  // When alt is pressed, increase B by 1.
  // If no shortcut keys are pressed then increase hex value by 1.
  // Keys can be pressed together to increase RGB channels. e.g trying different shades.
  let delta = 0;
  if (KeyboardShortcut.eventHasCtrlEquivalentKey(mouseEvent)) {
    delta += Math.pow(16, channelLen * 2);
  }
  if (mouseEvent.shiftKey) {
    delta += Math.pow(16, channelLen);
  }
  if (mouseEvent.altKey) {
    delta += 1;
  }
  if (delta === 0) {
    delta = 1;
  }
  if (direction === 'Down') {
    delta *= -1;
  }

  // Increase hex value by 1 and clamp from 0 ... maxValue.
  const maxValue = Math.pow(16, hexStrLen) - 1;
  const result = Platform.NumberUtilities.clamp(number + delta, 0, maxValue);

  // Ensure the result length is the same as the original hex value.
  let resultString = result.toString(16).toUpperCase();
  for (let i = 0, lengthDelta = hexStrLen - resultString.length; i < lengthDelta; ++i) {
    resultString = '0' + resultString;
  }
  return resultString;
}

export function modifiedFloatNumber(number: number, event: Event, modifierMultiplier?: number,
                                    range?: {min?: number, max?: number}): number|null {
  const direction = getValueModificationDirection(event);
  if (!direction) {
    return null;
  }

  const mouseEvent = (event as MouseEvent);

  // Precision modifier keys work with both mousewheel and up/down keys.
  // When ctrl is pressed, increase by 100.
  // When shift is pressed, increase by 10.
  // When alt is pressed, increase by 0.1.
  // Otherwise increase by 1.
  let delta = mouseEvent.type === 'mousemove' ? Math.abs(mouseEvent.movementX) : 1;
  if (KeyboardShortcut.eventHasCtrlEquivalentKey(mouseEvent)) {
    delta *= 100;
  } else if (mouseEvent.shiftKey) {
    delta *= 10;
  } else if (mouseEvent.altKey) {
    delta *= 0.1;
  }

  if (direction === 'Down') {
    delta *= -1;
  }
  if (modifierMultiplier) {
    delta *= modifierMultiplier;
  }

  // Make the new number and constrain it to a precision of 6, this matches numbers the engine returns.
  // Use the Number constructor to forget the fixed precision, so 1.100000 will print as 1.1.
  let result = Number((number + delta).toFixed(6));
  if (range?.min !== undefined) {
    result = Math.max(result, range.min);
  }
  if (range?.max !== undefined) {
    result = Math.min(result, range.max);
  }
  if (!String(result).match(numberRegex)) {
    return null;
  }
  return result;
}

export function createReplacementString(
    wordString: string, event: Event,
    customNumberHandler?: ((prefix: string, number: number, suffix: string) => string),
    stepping?: {step?: number, range?: {min?: number, max?: number}}): string|null {
  let prefix;
  let suffix;
  let number;
  let replacementString: string|null = null;
  let matches = /(.*#)([\da-fA-F]+)(.*)/.exec(wordString);
  if (matches?.length) {
    prefix = matches[1];
    suffix = matches[3];
    number = modifiedHexValue(matches[2], event);
    if (number !== null) {
      replacementString = prefix + number + suffix;
    }
  } else {
    matches = /(.*?)(-?(?:\d+(?:\.\d+)?|\.\d+))(.*)/.exec(wordString);
    if (matches?.length) {
      prefix = matches[1];
      suffix = matches[3];
      number = modifiedFloatNumber(parseFloat(matches[2]), event, stepping?.step, stepping?.range);
      if (number !== null) {
        replacementString =
            customNumberHandler ? customNumberHandler(prefix, number, suffix) : prefix + number + suffix;
      }
    }
  }
  return replacementString;
}

export function isElementValueModification(event: Event): boolean {
  if (event instanceof MouseEvent) {
    const {type} = event;
    return type === 'mousemove' || type === 'wheel';
  }
  if (event instanceof KeyboardEvent) {
    const {key} = event;
    return key === 'ArrowUp' || key === 'ArrowDown' || key === 'PageUp' || key === 'PageDown';
  }
  return false;
}

export function handleElementValueModifications(
    event: Event, element: Element, finishHandler?: ((arg0: string, arg1: string) => void),
    suggestionHandler?: ((arg0: string) => boolean),
    customNumberHandler?: ((arg0: string, arg1: number, arg2: string) => string)): boolean {
  if (!isElementValueModification(event)) {
    return false;
  }
  void VisualLogging.logKeyDown(event.currentTarget, event, 'element-value-modification');

  const selection = element.getComponentSelection();
  if (!selection?.rangeCount) {
    return false;
  }

  const selectionRange = selection.getRangeAt(0);
  if (!selectionRange.commonAncestorContainer.isSelfOrDescendant(element)) {
    return false;
  }

  const originalValue = element.textContent;
  const wordRange =
      rangeOfWord(selectionRange.startContainer, selectionRange.startOffset, StyleValueDelimiters, element);
  const wordString = wordRange.toString();

  if (suggestionHandler?.(wordString)) {
    return false;
  }

  const replacementString = createReplacementString(wordString, event, customNumberHandler);

  if (replacementString) {
    const replacementTextNode = document.createTextNode(replacementString);

    wordRange.deleteContents();
    wordRange.insertNode(replacementTextNode);

    const finalSelectionRange = document.createRange();
    finalSelectionRange.setStart(replacementTextNode, 0);
    finalSelectionRange.setEnd(replacementTextNode, replacementString.length);

    selection.removeAllRanges();
    selection.addRange(finalSelectionRange);

    event.handled = true;
    event.preventDefault();

    if (finishHandler) {
      finishHandler(originalValue || '', replacementString);
    }

    return true;
  }
  return false;
}

export function openLinkExternallyLabel(): string {
  return i18nString(UIStrings.openInNewTab);
}

export function copyLinkAddressLabel(): string {
  return i18nString(UIStrings.copyLinkAddress);
}

export function copyFileNameLabel(): string {
  return i18nString(UIStrings.copyFileName);
}

export function anotherProfilerActiveLabel(): string {
  return i18nString(UIStrings.anotherProfilerIsAlreadyActive);
}

export function asyncFragmentLabel(
    stackTrace: StackTrace.StackTrace.StackTrace|StackTrace.StackTrace.DebuggableStackTrace,
    asyncFragment: StackTrace.StackTrace.AsyncFragment): string {
  const description = asyncFragment.description;
  if (!description) {
    return i18nString(UIStrings.asyncCall);
  }

  if (description === 'Promise.resolve') {
    return i18nString(UIStrings.promiseResolvedAsync);
  }
  if (description === 'Promise.reject') {
    return i18nString(UIStrings.promiseRejectedAsync);
  }

  if (description === 'await') {
    const asyncFragments = stackTrace.asyncFragments;
    const index = asyncFragments.indexOf(asyncFragment);
    let previousFragment: StackTrace.StackTrace.Fragment|undefined;

    if (index === 0) {
      previousFragment = stackTrace.syncFragment;
    } else if (index > 0) {
      previousFragment = asyncFragments[index - 1];
    }

    const lastPreviousFrame = previousFragment?.frames.at(-1);
    if (lastPreviousFrame) {
      const lastPreviousFrameName = beautifyFunctionName(lastPreviousFrame.name || '');
      return `await in ${lastPreviousFrameName}`;
    }
  }
  return description;
}

export function addPlatformClass(element: HTMLElement): void {
  element.classList.add('platform-' + Host.Platform.platform());
}

export function installComponentRootStyles(element: HTMLElement): void {
  appendStyle(element, inspectorCommonStyles);
  appendStyle(element, Buttons.textButtonStyles);

  // Detect overlay scrollbar enable by checking for nonzero scrollbar width.
  if (!Host.Platform.isMac() && measuredScrollbarWidth(element.ownerDocument) === 0) {
    element.classList.add('overlay-scrollbar-enabled');
  }
}

function windowFocused(document: Document, event: Event): void {
  if (event.target instanceof Window && event.target.document.nodeType === Node.DOCUMENT_NODE) {
    document.body.classList.remove('inactive');
  }
}

function windowBlurred(document: Document, event: Event): void {
  if (event.target instanceof Window && event.target.document.nodeType === Node.DOCUMENT_NODE) {
    document.body.classList.add('inactive');
  }
}

export class ElementFocusRestorer {
  private element: HTMLElement|null;
  private previous: HTMLElement|null;
  constructor(element: Element) {
    this.element = (element as HTMLElement | null);
    this.previous = (deepActiveElement(element.ownerDocument) as HTMLElement | null);
    (element as HTMLElement).focus();
  }

  restore(): void {
    if (!this.element) {
      return;
    }
    if (this.element.hasFocus() && this.previous) {
      this.previous.focus();
    }
    this.previous = null;
    this.element = null;
  }
}

export function runCSSAnimationOnce(element: Element, className: string): void {
  function animationEndCallback(): void {
    element.classList.remove(className);
    element.removeEventListener('animationend', animationEndCallback, false);
    element.removeEventListener('animationcancel', animationEndCallback, false);
  }

  // Remove class if it exists.
  element.classList.toggle(className, /* force=*/ false);
  element.addEventListener('animationend', animationEndCallback, false);
  element.addEventListener('animationcancel', animationEndCallback, false);
  element.classList.add(className);
}

class AnimateOnDirective extends Lit.Directive.Directive {
  #previousValue = false;

  render(_condition: boolean, _className: string): void {
    return undefined;  // Directives don't have to render HTML
  }

  override update(part: Lit.Directive.ElementPart, [condition, className]: [boolean, string]): void {
    const el = part.element as HTMLElement;

    // Only trigger if the condition transitioned from false -> true
    if (condition && !this.#previousValue) {
      this.#animate(el, className);
    }

    this.#previousValue = condition;
  }

  #animate(el: HTMLElement, className: string): void {
    runCSSAnimationOnce(el, className);
  }
}

export const animateOn: (_condition: boolean, _className: string) => Lit.DirectiveResult<typeof AnimateOnDirective> =
    Lit.Directive.directive(AnimateOnDirective);

export function measurePreferredSize(element: Element, containerElement?: Element|null): Geometry.Size {
  const oldParent = element.parentElement;
  const oldNextSibling = element.nextSibling;
  containerElement = containerElement || element.ownerDocument.body;
  containerElement.appendChild(element);
  element.positionAt(0, 0);
  const result = element.getBoundingClientRect();

  element.positionAt(undefined, undefined);
  if (oldParent) {
    oldParent.insertBefore(element, oldNextSibling);
  } else {
    element.remove();
  }
  return new Geometry.Size(result.width, result.height);
}

class InvokeOnceHandlers {
  private handlers: Map<object, Set<(...args: any[]) => void>>|null;
  private readonly autoInvoke: boolean;
  constructor(autoInvoke: boolean) {
    this.handlers = null;
    this.autoInvoke = autoInvoke;
  }

  add(object: Object, method: () => void): void {
    if (!this.handlers) {
      this.handlers = new Map();
      if (this.autoInvoke) {
        this.scheduleInvoke();
      }
    }
    let methods = this.handlers.get(object);
    if (!methods) {
      methods = new Set();
      this.handlers.set(object, methods);
    }
    methods.add(method);
  }
  scheduleInvoke(): void {
    if (this.handlers) {
      requestAnimationFrame(this.invoke.bind(this));
    }
  }

  private invoke(): void {
    const handlers = this.handlers;
    this.handlers = null;
    if (handlers) {
      for (const [object, methods] of handlers) {
        for (const method of methods) {
          method.call(object);
        }
      }
    }
  }
}

let coalescingLevel = 0;
let postUpdateHandlers: InvokeOnceHandlers|null = null;

export function startBatchUpdate(): void {
  if (!coalescingLevel++) {
    postUpdateHandlers = new InvokeOnceHandlers(false);
  }
}

export function endBatchUpdate(): void {
  if (--coalescingLevel) {
    return;
  }

  if (postUpdateHandlers) {
    postUpdateHandlers.scheduleInvoke();
    postUpdateHandlers = null;
  }
}

export class LongClickController {
  private readonly element: Element;
  private readonly callback: (arg0: Event) => void;
  private readonly editKey: (arg0: KeyboardEvent) => boolean;
  private longClickData!: {
    mouseUp: (arg0: Event) => void,
    mouseDown: (arg0: Event) => void,
    reset: () => void,
  }|undefined;
  private longClickInterval!: number|undefined;

  constructor(element: Element, callback: (arg0: Event) => void,
              isEditKeyFunc: (arg0: KeyboardEvent) => boolean = (event):
                  boolean => Platform.KeyboardUtilities.isEnterOrSpaceKey(event)) {
    this.element = element;
    this.callback = callback;
    this.editKey = isEditKeyFunc;
    this.enable();
  }

  reset(): void {
    if (this.longClickInterval) {
      clearInterval(this.longClickInterval);
      delete this.longClickInterval;
    }
  }

  private enable(): void {
    if (this.longClickData) {
      return;
    }
    const boundKeyDown = keyDown.bind(this);
    const boundKeyUp = keyUp.bind(this);
    const boundMouseDown = mouseDown.bind(this);
    const boundMouseUp = mouseUp.bind(this);
    const boundReset = this.reset.bind(this);

    this.element.addEventListener('keydown', boundKeyDown, false);
    this.element.addEventListener('keyup', boundKeyUp, false);
    this.element.addEventListener('pointerdown', boundMouseDown, false);
    this.element.addEventListener('pointerout', boundReset, false);
    this.element.addEventListener('pointerup', boundMouseUp, false);
    this.element.addEventListener('click', boundReset, true);

    this.longClickData = {mouseUp: boundMouseUp, mouseDown: boundMouseDown, reset: boundReset};

    function keyDown(this: LongClickController, e: Event): void {
      if (this.editKey(e as KeyboardEvent)) {
        const callback = this.callback;
        this.longClickInterval = window.setTimeout(callback.bind(null, e), LongClickController.TIME_MS);
      }
    }

    function keyUp(this: LongClickController, e: Event): void {
      if (this.editKey(e as KeyboardEvent)) {
        this.reset();
      }
    }

    function mouseDown(this: LongClickController, e: Event): void {
      if ((e as MouseEvent).which !== 1) {
        return;
      }
      const callback = this.callback;
      this.longClickInterval = window.setTimeout(callback.bind(null, e), LongClickController.TIME_MS);
    }

    function mouseUp(this: LongClickController, e: Event): void {
      if ((e as MouseEvent).which !== 1) {
        return;
      }
      this.reset();
    }
  }

  dispose(): void {
    if (!this.longClickData) {
      return;
    }
    this.element.removeEventListener('pointerdown', this.longClickData.mouseDown, false);
    this.element.removeEventListener('pointerout', this.longClickData.reset, false);
    this.element.removeEventListener('pointerup', this.longClickData.mouseUp, false);
    this.element.addEventListener('click', this.longClickData.reset, true);
    delete this.longClickData;
  }

  static readonly TIME_MS = 200;
}

export function initializeUIUtils(document: Document): void {
  document.body.classList.toggle('inactive', !document.hasFocus());
  if (document.defaultView) {
    document.defaultView.addEventListener('focus', windowFocused.bind(undefined, document), false);
    document.defaultView.addEventListener('blur', windowBlurred.bind(undefined, document), false);
  }
  document.addEventListener('focus', focusChanged.bind(undefined), true);

  const body = (document.body as Element);
  GlassPane.setContainer(body);
}

export function beautifyFunctionName(name: string): string {
  return name || i18nString(UIStrings.anonymous);
}

export const createTextChild = (element: Element|DocumentFragment, text: string): Text => {
  const textNode = element.ownerDocument.createTextNode(text);
  element.appendChild(textNode);
  return textNode;
};

export const createTextChildren = (element: Element|DocumentFragment, ...childrenText: string[]): void => {
  for (const child of childrenText) {
    createTextChild(element, child);
  }
};

export function createTextButton(text: string, clickHandler?: ((arg0: Event) => void), opts?: {
  className?: string,
  jslogContext?: string,
  variant?: Buttons.Button.Variant,
  title?: string,
  icon?: string,
}): Buttons.Button.Button {
  const button = new Buttons.Button.Button();
  if (opts?.className) {
    button.className = opts.className;
  }

  button.textContent = text;
  button.iconName = opts?.icon;
  button.variant = opts?.variant ? opts.variant : Buttons.Button.Variant.OUTLINED;
  if (clickHandler) {
    button.addEventListener('click', clickHandler);
    button.addEventListener('keydown', (event: KeyboardEvent): void => {
      if (event.key === 'Enter' || event.key === 'Space') {
        // Make sure we don't propagate 'Enter' or 'Space' key events to parents,
        // so that these get turned into 'click' events properly.
        event.stopImmediatePropagation();
      }
    });
  }
  if (opts?.jslogContext) {
    button.setAttribute('jslog', `${VisualLogging.action().track({click: true}).context(opts.jslogContext)}`);
  }
  if (opts?.title) {
    button.setAttribute('title', opts.title);
  }
  button.type = 'button';
  return button;
}

export function createInput(className?: string, type?: string, jslogContext?: string): HTMLInputElement {
  const element = document.createElement('input');
  if (className) {
    element.className = className;
  }
  element.spellcheck = false;
  element.classList.add('harmony-input');
  if (type) {
    element.type = type;
  }
  if (jslogContext) {
    element.setAttribute('jslog',
                         `${VisualLogging.textField().track({keydown: 'Enter', change: true}).context(jslogContext)}`);
  }
  return element;
}

export function createSelect(name: string,
                             options: string[]|Array<Map<string, string[]>>|Set<string>): HTMLSelectElement {
  const select = document.createElement('select');
  ARIAUtils.setLabel(select, name);
  for (const option of options) {
    if (option instanceof Map) {
      for (const [key, value] of option) {
        const optGroup = select.createChild('optgroup');
        optGroup.label = key;
        for (const child of value) {
          if (typeof child === 'string') {
            optGroup.appendChild(createOption(child, child, Platform.StringUtilities.toKebabCase(child)));
          }
        }
      }
    } else if (typeof option === 'string') {
      select.add(createOption(option, option, Platform.StringUtilities.toKebabCase(option)));
    }
  }
  return select;
}

export function createOption(title: string, value?: string, jslogContext?: string): HTMLOptionElement {
  const result = new Option(title, value || title);
  if (jslogContext) {
    result.setAttribute('jslog', `${VisualLogging.item(jslogContext).track({click: true})}`);
  }
  return result;
}

export function createLabel(title: string, className?: string, associatedControl?: Element): Element {
  const element = document.createElement('label');
  if (className) {
    element.className = className;
  }
  element.textContent = title;
  if (associatedControl) {
    ARIAUtils.bindLabelToControl(element, associatedControl);
  }

  return element;
}

export function createIconLabel(
    options: {iconName: string, title?: string, color?: string, width?: '14px'|'20px', height?: '14px'|'20px'}):
    DevToolsIconLabel {
  const element = document.createElement('dt-icon-label');
  if (options.title) {
    element.createChild('span').textContent = options.title;
  }
  element.data = {
    iconName: options.iconName,
    color: options.color ?? 'var(--icon-default)',
    width: options.width ?? '14px',
    height: options.height ?? '14px',
  };
  return element;
}

/**
 * Creates a radio button, which is comprised of a `<label>` and an `<input type="radio">` element.
 *
 * The returned pair contains the `label` element and and the `radio` input element. The latter is
 * a child of the `label`, and therefore no association via `for` attribute is necessary to make
 * the radio button accessible.
 *
 * The element is automatically styled correctly, as long as the core styles (in particular
 * `inspectorCommon.css` is injected into the current document / shadow root). The lit
 * equivalent of calling this method is:
 *
 * ```js
 * const jslog = VisualLogging.toggle().track({change: true}).context(jslogContext);
 * html`<label><input type="radio" name=${name} jslog=${jslog}>${title}</label>`
 * ```
 *
 * @param name the name of the radio group.
 * @param title the label text for the radio button.
 * @param jslogContext the context string for the `jslog` attribute.
 * @returns the pair of `HTMLLabelElement` and `HTMLInputElement`.
 * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Element/input/radio
 */
export function createRadioButton(name: string, title: string,
                                  jslogContext: string): {label: HTMLLabelElement, radio: HTMLInputElement} {
  const label = document.createElement('label');
  const radio = label.createChild('input');
  radio.type = 'radio';
  radio.name = name;
  radio.setAttribute('jslog', `${VisualLogging.toggle().track({change: true}).context(jslogContext)}`);
  createTextChild(label, title);
  return {label, radio};
}

/**
 * Creates an `<input type="range">` element with the specified parameters (a slider)
 * and a `step` of 1 (the default for the element).
 *
 * The element is automatically styled correctly, as long as the core styles (in particular
 * `inspectorCommon.css` is injected into the current document / shadow root). The lit
 * equivalent of calling this method is:
 *
 * ```js
 * html`<input type="range" min=${min} max=${max} tabindex=${tabIndex}>`
 * ```
 *
 * @param min the minimum allowed value.
 * @param max the maximum allowed value.
 * @param tabIndex the value for the `tabindex` attribute.
 * @returns the newly created `HTMLInputElement` for the slider.
 * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Element/input/range
 */
export function createSlider(min: number, max: number, tabIndex: number): HTMLInputElement {
  const element = document.createElement('input');
  element.type = 'range';
  element.min = String(min);
  element.max = String(max);
  element.tabIndex = tabIndex;
  return element;
}

export function setTitle(element: HTMLElement, title: string): void {
  ARIAUtils.setLabel(element, title);
  Tooltip.install(element, title);
}

export class CheckboxLabel extends HTMLElement {
  static readonly observedAttributes: string[] =
      ['checked', 'disabled', 'indeterminate', 'name', 'title', 'aria-label', 'small', 'jslogcontext'];

  readonly #shadowRoot!: DocumentFragment;
  #checkboxElement!: HTMLInputElement;
  #textElement!: HTMLElement;

  constructor() {
    super();
    CheckboxLabel.lastId = CheckboxLabel.lastId + 1;
    const id = 'ui-checkbox-label' + CheckboxLabel.lastId;
    this.#shadowRoot = createShadowRootWithCoreStyles(this, {cssFile: checkboxTextLabelStyles, delegatesFocus: true});
    this.#checkboxElement = this.#shadowRoot.createChild('input');
    this.#checkboxElement.type = 'checkbox';
    this.#checkboxElement.setAttribute('id', id);
    // Change event is not composable, so it doesn't bubble up through the shadow root.
    this.#checkboxElement.addEventListener('change', () => this.dispatchEvent(new Event('change')));
    this.#textElement = this.#shadowRoot.createChild('label', 'devtools-checkbox-text');
    this.#textElement.setAttribute('for', id);
    // Click events are composable, so both label and checkbox bubble up through the shadow root.
    // However, clicking the label, also triggers the checkbox click, so we stop the label event
    // propagation here to avoid duplicate events.
    this.#textElement.addEventListener('click', e => e.stopPropagation());
    this.#textElement.createChild('slot');
  }

  static create(title?: Platform.UIString.LocalizedString, checked?: boolean,
                subtitle?: Platform.UIString.LocalizedString, jslogContext?: string, small?: boolean,
                tooltip?: Platform.UIString.LocalizedString): CheckboxLabel {
    const element = document.createElement('devtools-checkbox');
    element.#checkboxElement.checked = Boolean(checked);
    if (jslogContext) {
      element.jslogContext = jslogContext;
    }
    if (title !== undefined) {
      element.#textElement.textContent = title;
      if (subtitle !== undefined) {
        element.#textElement.createChild('div', 'devtools-checkbox-subtitle').textContent = subtitle;
      }
    }
    // checkboxElement tooltip: tooltip first, then title (custom tooltip takes precedence for the input)
    const inputTooltip = tooltip ?? title;
    if (inputTooltip) {
      element.#checkboxElement.title = inputTooltip;
      // Set aria-description for screen reader announcement
      element.#checkboxElement.setAttribute('aria-description', inputTooltip);
    }
    element.#checkboxElement.classList.toggle('small', small);
    return element;
  }

  attributeChangedCallback(name: string, oldValue: string|null, newValue: string|null): void {
    if (name === 'checked') {
      this.#checkboxElement.checked = newValue !== null;
    } else if (name === 'disabled') {
      this.#checkboxElement.disabled = newValue !== null;
    } else if (name === 'indeterminate') {
      this.#checkboxElement.indeterminate = newValue !== null;
    } else if (name === 'name') {
      this.#checkboxElement.name = newValue ?? '';
    } else if (name === 'title') {
      this.#checkboxElement.title = newValue ?? '';
      this.#textElement.title = newValue ?? '';
    } else if (name === 'aria-label') {
      this.#checkboxElement.ariaLabel = newValue;
    } else if (name === 'small') {
      this.#checkboxElement.classList.toggle('small', newValue !== null);
    } else if (name === 'jslogcontext' && oldValue !== newValue) {
      const oldCheckbox = this.#checkboxElement;
      const hadFocus = this.shadowRoot?.activeElement === oldCheckbox;
      const newCheckbox = oldCheckbox.cloneNode(false) as HTMLInputElement;
      newCheckbox.checked = oldCheckbox.checked;
      newCheckbox.disabled = oldCheckbox.disabled;
      newCheckbox.indeterminate = oldCheckbox.indeterminate;
      if (newValue) {
        newCheckbox.setAttribute('jslog', `${VisualLogging.toggle().track({change: true}).context(newValue)}`);
      } else {
        newCheckbox.removeAttribute('jslog');
      }
      newCheckbox.addEventListener('change', () => this.dispatchEvent(new Event('change')));
      oldCheckbox.replaceWith(newCheckbox);
      this.#checkboxElement = newCheckbox;
      if (hadFocus) {
        newCheckbox.focus();
      }
    }
  }

  getLabelText(): string|null {
    return this.#textElement.textContent;
  }

  setLabelText(content: string): void {
    this.#textElement.textContent = content;
  }

  override get ariaLabel(): string|null {
    return this.#checkboxElement.ariaLabel;
  }

  override set ariaLabel(ariaLabel: string) {
    this.setAttribute('aria-label', ariaLabel);
  }

  get checked(): boolean {
    return this.#checkboxElement.checked;
  }

  set checked(checked: boolean) {
    // The attribute does not change when the user toggles the checkbox. So the
    // attribute can already have the new value when the checkbox does not.
    this.#checkboxElement.checked = Boolean(checked);
    // Coerce explicitly: `toggleAttribute(name, undefined)` toggles the
    // attribute instead of removing it, which would flip the state when a
    // Lit `.checked=${...}` binding receives `undefined`.
    this.toggleAttribute('checked', Boolean(checked));
  }

  get small(): boolean {
    return this.hasAttribute('small');
  }

  set small(small: boolean) {
    this.toggleAttribute('small', small);
  }

  set disabled(disabled: boolean) {
    this.toggleAttribute('disabled', disabled);
  }

  get disabled(): boolean {
    return this.#checkboxElement.disabled;
  }

  set indeterminate(indeterminate: boolean) {
    // The attribute does not change when the user clicks the checkbox. So the
    // attribute can already have the new value when the checkbox does not.
    this.#checkboxElement.indeterminate = Boolean(indeterminate);
    this.toggleAttribute('indeterminate', Boolean(indeterminate));
  }

  get indeterminate(): boolean {
    return this.#checkboxElement.indeterminate;
  }

  override set title(title: string) {
    this.setAttribute('title', title);
  }

  override get title(): string {
    return this.#checkboxElement.title;
  }

  set name(name: string) {
    this.setAttribute('name', name);
  }

  get name(): string {
    return this.#checkboxElement.name;
  }

  set jslogContext(jslogContext: string|null|undefined) {
    if (jslogContext) {
      this.setAttribute('jslogcontext', jslogContext);
    } else {
      this.removeAttribute('jslogcontext');
    }
  }

  get jslogContext(): string|null {
    return this.getAttribute('jslogcontext');
  }

  override click(): void {
    this.#checkboxElement.click();
  }

  /** Only to be used when the checkbox label is 'generated' (a regex, a className, etc). Most checkboxes should be create()'d with UIStrings */
  static createWithStringLiteral(title?: string, checked?: boolean, jslogContext?: string,
                                 small?: boolean): CheckboxLabel {
    const stringLiteral = title as Platform.UIString.LocalizedString;
    return CheckboxLabel.create(stringLiteral, checked, undefined, jslogContext, small);
  }

  private static lastId = 0;
}

customElements.define('devtools-checkbox', CheckboxLabel);

export class DevToolsIconLabel extends HTMLElement {
  readonly #icon: Icon;

  constructor() {
    super();
    const root = createShadowRootWithCoreStyles(this);
    this.#icon = new Icon();
    this.#icon.style.setProperty('margin-right', '4px');
    this.#icon.style.setProperty('vertical-align', 'baseline');
    root.appendChild(this.#icon);
    root.createChild('slot');
  }

  set data(data: IconData) {
    this.#icon.data = data;
    if (data.height === '14px') {
      this.#icon.style.setProperty('margin-bottom', '-2px');
    } else if (data.height === '20px') {
      this.#icon.style.setProperty('margin-bottom', '2px');
    }
  }
}

// eslint-disable-next-line @devtools/enforce-custom-element-prefix
customElements.define('dt-icon-label', DevToolsIconLabel);

export class DevToolsSmallBubble extends HTMLElement {
  private textElement: Element;

  constructor() {
    super();
    const root = createShadowRootWithCoreStyles(this, {cssFile: smallBubbleStyles});
    this.textElement = root.createChild('div');
    this.textElement.className = 'info';
    this.textElement.createChild('slot').name = 'icon';
    this.textElement.createChild('span').createChild('slot');
  }

  set type(type: string) {
    this.textElement.className = type;
  }
}

// eslint-disable-next-line @devtools/enforce-custom-element-prefix
customElements.define('dt-small-bubble', DevToolsSmallBubble);

export class DevToolsCloseButton extends HTMLElement {
  #button: Buttons.Button.Button;

  constructor() {
    super();
    const root = createShadowRootWithCoreStyles(this);
    this.#button = new Buttons.Button.Button();
    this.#button.data = {variant: Buttons.Button.Variant.ICON, iconName: 'cross'};
    this.#button.classList.add('close-button');
    this.#button.setAttribute('jslog', `${VisualLogging.close().track({click: true})}`);
    Tooltip.install(this.#button, i18nString(UIStrings.close));
    ARIAUtils.setLabel(this.#button, i18nString(UIStrings.close));
    root.appendChild(this.#button);
  }

  setAccessibleName(name: string): void {
    ARIAUtils.setLabel(this.#button, name);
  }

  setSize(size: Buttons.Button.Size): void {
    this.#button.size = size;
  }

  set size(size: Buttons.Button.Size) {
    this.setSize(size);
  }

  setTabbable(tabbable: boolean): void {
    if (tabbable) {
      this.#button.tabIndex = 0;
    } else {
      this.#button.tabIndex = -1;
    }
  }

  set tabbable(tabbable: boolean) {
    this.setTabbable(tabbable);
  }

  override focus(): void {
    this.#button.focus();
  }
}

// eslint-disable-next-line @devtools/enforce-custom-element-prefix
customElements.define('dt-close-button', DevToolsCloseButton);

export function bindInput(input: HTMLInputElement, apply: (arg0: string) => void, validate: (arg0: string) => boolean,
                          numeric: boolean, modifierMultiplier?: number): {
  setValue: (arg0: string) => void,
  cleanup: () => void,
} {
  const onFocus = input.select.bind(input);
  input.addEventListener('change', onChange, false);
  input.addEventListener('input', onInput, false);
  input.addEventListener('keydown', onKeyDown, false);
  input.addEventListener('focus', onFocus, false);

  function onInput(): void {
    input.classList.toggle('error-input', !validate(input.value));
  }

  function onChange(): void {
    const valid = validate(input.value);
    input.classList.toggle('error-input', !valid);
    if (valid) {
      apply(input.value);
    }
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.isComposing) {
      const valid = validate(input.value);
      if (valid) {
        apply(input.value);
      }
      event.preventDefault();
      return;
    }

    if (!numeric) {
      return;
    }

    const value = modifiedFloatNumber(parseFloat(input.value), event, modifierMultiplier);
    if (value === null) {
      return;
    }
    const stringValue = String(value);
    const valid = validate(stringValue);
    if (valid) {
      setValue(stringValue);
    }
    event.preventDefault();
  }

  function setValue(value: string): void {
    if (value === input.value) {
      return;
    }
    const valid = validate(value);
    input.classList.toggle('error-input', !valid);
    input.value = value;
  }

  function cleanup(): void {
    input.removeEventListener('change', onChange, false);
    input.removeEventListener('input', onInput, false);
    input.removeEventListener('keydown', onKeyDown, false);
    input.removeEventListener('focus', onFocus, false);
  }

  return {setValue, cleanup};
}

export function trimText(context: CanvasRenderingContext2D, text: string, maxWidth: number,
                         trimFunction: (arg0: string, arg1: number) => string): string {
  const maxLength = 200;
  if (maxWidth <= 10) {
    return '';
  }
  if (text.length > maxLength) {
    text = trimFunction(text, maxLength);
  }
  const textWidth = measureTextWidth(context, text);
  if (textWidth <= maxWidth) {
    return text;
  }

  let l = 0;
  let r: number = text.length;
  let lv = 0;
  let rv: number = textWidth;
  while (l < r && lv !== rv && lv !== maxWidth) {
    const m = Math.ceil(l + (r - l) * (maxWidth - lv) / (rv - lv));
    const mv = measureTextWidth(context, trimFunction(text, m));
    if (mv <= maxWidth) {
      l = m;
      lv = mv;
    } else {
      r = m - 1;
      rv = mv;
    }
  }
  text = trimFunction(text, l);
  return text !== '…' ? text : '';
}

export function trimTextMiddle(context: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  return trimText(context, text, maxWidth, (text, width) => Platform.StringUtilities.trimMiddle(text, width));
}

export function trimTextEnd(context: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  return trimText(context, text, maxWidth, (text, width) => Platform.StringUtilities.trimEndWithMaxLength(text, width));
}

export function measureTextWidth(context: CanvasRenderingContext2D, text: string): number {
  const maxCacheableLength = 200;
  if (text.length > maxCacheableLength) {
    return context.measureText(text).width;
  }

  if (!measureTextWidthCache) {
    measureTextWidthCache = new Map();
  }
  const font = context.font;
  let textWidths = measureTextWidthCache.get(font);
  if (!textWidths) {
    textWidths = new Map();
    measureTextWidthCache.set(font, textWidths);
  }
  let width = textWidths.get(text);
  if (!width) {
    width = context.measureText(text).width;
    textWidths.set(text, width);
  }
  return width;
}

let measureTextWidthCache: Map<string, Map<string, number>>|null = null;

export function loadImage(url: string): Promise<HTMLImageElement|null> {
  return new Promise(fulfill => {
    const image = new Image();
    image.addEventListener('load', () => fulfill(image));
    image.addEventListener('error', () => fulfill(null));
    image.src = url;
  });
}

/**
 * Creates a file selector element.
 * @param callback the function that will be called with the file the user selected
 * @param accept optionally used to set the [`accept`](https://developer.mozilla.org/en-US/docs/Web/HTML/Attributes/accept) parameter to limit file-types the user can pick.
 */
export function createFileSelectorElement(callback: (arg0: File) => void, accept?: string): HTMLInputElement {
  const fileSelectorElement = document.createElement('input');
  fileSelectorElement.type = 'file';
  if (accept) {
    fileSelectorElement.setAttribute('accept', accept);
  }
  fileSelectorElement.style.display = 'none';
  fileSelectorElement.tabIndex = -1;
  fileSelectorElement.addEventListener('change', () => {
    if (fileSelectorElement.files?.length) {
      callback(fileSelectorElement.files[0]);
    }
  });
  fileSelectorElement.addEventListener('click', () => {
    fileSelectorElement.value = '';
  });

  return fileSelectorElement;
}

export const MaxLengthForDisplayedURLs = 150;
export const MaxLengthForDisplayedURLsInConsole = 40;

export class MessageDialog {
  static async show(header: string, message: string, where?: Element|Document, jslogContext?: string): Promise<void> {
    const dialog = new Dialog(jslogContext);
    dialog.setSizeBehavior(SizeBehavior.MEASURE_CONTENT);
    dialog.setDimmed(true);
    const shadowRoot = createShadowRootWithCoreStyles(dialog.contentElement, {cssFile: confirmDialogStyles});
    const content = shadowRoot.createChild('div', 'widget');
    await new Promise(resolve => {
      const okButton = createTextButton(i18nString(UIStrings.ok), resolve,
                                        {jslogContext: 'confirm', variant: Buttons.Button.Variant.PRIMARY});
      content.createChild('span', 'header').textContent = header;
      content.createChild('div', 'message').createChild('span').textContent = message;
      content.createChild('div', 'button').appendChild(okButton);
      dialog.setOutsideClickCallback(event => {
        event.consume();
        resolve(undefined);
      });
      dialog.show(where);
      okButton.focus();
    });
    dialog.hide();
  }
}

export class ConfirmDialog {
  static async show(message: string, header?: string, where?: Element|Document|WidgetUtils.AnyWidget,
                    options?: ConfirmDialogOptions): Promise<boolean> {
    const dialog = new Dialog(options?.jslogContext);
    dialog.setSizeBehavior(SizeBehavior.MEASURE_CONTENT);
    dialog.setDimmed(true);
    ARIAUtils.setLabel(dialog.contentElement, message);
    const shadowRoot = createShadowRootWithCoreStyles(dialog.contentElement, {cssFile: confirmDialogStyles});
    const content = shadowRoot.createChild('div', 'widget');
    if (header) {
      content.createChild('span', 'header').textContent = header;
    }
    content.createChild('div', 'message').createChild('span').textContent = message;
    const buttonsBar = content.createChild('div', 'button');
    const result = await new Promise<boolean>(resolve => {
      const okButton = createTextButton(
          /* text= */ options?.okButtonLabel || i18nString(UIStrings.ok), /* clickHandler= */ () => resolve(true),
          {jslogContext: 'confirm', variant: Buttons.Button.Variant.PRIMARY});
      buttonsBar.appendChild(okButton);
      buttonsBar.appendChild(createTextButton(options?.cancelButtonLabel || i18nString(UIStrings.cancel),
                                              () => resolve(false), {jslogContext: 'cancel'}));
      dialog.setOutsideClickCallback(event => {
        event.consume();
        resolve(false);
      });
      dialog.show(where instanceof Widget ? where.element : where);
      okButton.focus();
    });
    dialog.hide();
    return result;
  }
}

export function formatTimestamp(timestamp: number, full: boolean): string {
  const date = new Date(timestamp);
  const yymmdd = date.getFullYear() + '-' + leadZero(date.getMonth() + 1, 2) + '-' + leadZero(date.getDate(), 2);
  const hhmmssfff = leadZero(date.getHours(), 2) + ':' + leadZero(date.getMinutes(), 2) + ':' +
      leadZero(date.getSeconds(), 2) + '.' + leadZero(date.getMilliseconds(), 3);
  return full ? (yymmdd + ' ' + hhmmssfff) : hhmmssfff;

  function leadZero(value: number, length: number): string {
    const valueString = String(value);
    return valueString.padStart(length, '0');
  }
}

export const isScrolledToBottom = (element: Element): boolean => {
  // This code works only for 0-width border.
  // The scrollTop, clientHeight and scrollHeight are computed in double values internally.
  // However, they are exposed to javascript differently, each being either rounded (via
  // round, ceil or floor functions) or left intouch.
  // This adds up a total error up to 2.
  return Math.abs(element.scrollTop + element.clientHeight - element.scrollHeight) <= 2;
};

export function createSVGChild<K extends keyof SVGElementTagNameMap>(element: Element, childType: K,
                                                                     className?: string): SVGElementTagNameMap[K] {
  const child = element.ownerDocument.createElementNS('http://www.w3.org/2000/svg', childType);
  if (className) {
    child.setAttribute('class', className);
  }
  element.appendChild(child);
  return child;
}

export const enclosingNodeOrSelfWithNodeNameInArray =
    <T extends keyof HTMLElementTagNameMap>(initialNode: Node, nameArray: T[]): HTMLElementTagNameMap[T]|null => {
      let node: (Node|null)|Node = initialNode;
      for (; node && node !== initialNode.ownerDocument; node = node.parentNodeOrShadowHost()) {
        for (let i = 0; i < nameArray.length; ++i) {
          if (node.nodeName.toLowerCase() === nameArray[i].toLowerCase()) {
            return node as HTMLElementTagNameMap[T];
          }
        }
      }
      return null;
    };

export const enclosingNodeOrSelfWithNodeName = function<T extends keyof HTMLElementTagNameMap>(
    node: Node, nodeName: T): HTMLElementTagNameMap[T]|null {
  return enclosingNodeOrSelfWithNodeNameInArray(node, [nodeName]);
};

export const deepElementFromPoint = (document: Document|ShadowRoot|null|undefined, x: number, y: number): Node|null => {
  let container: (ShadowRoot|null)|(Document | ShadowRoot | null | undefined) = document;
  let node: Element|null = null;
  while (container) {
    const innerNode = container.elementFromPoint(x, y);
    if (!innerNode || node === innerNode) {
      break;
    }
    node = innerNode;
    container = node.shadowRoot;
  }
  return node;
};

export const deepElementFromEvent = (ev: Event): Node|null => {
  const event = (ev as MouseEvent);
  // Synthetic and keyboard-triggered MouseEvents still report `which === 1`
  // (`button === 0`) alongside zero coordinates, where `elementFromPoint(0, 0)`
  // would hit an unrelated element at the viewport origin.
  if (!event.pageX && !event.pageY && !event.clientX && !event.clientY && !event.movementX && !event.movementY) {
    if (typeof ev.composedPath !== 'function') {
      return null;
    }
    return ev.composedPath().find((node): node is Element => node instanceof Element) ?? null;
  }
  const root = event.target && (event.target as Element).getComponentRoot();
  return root ? deepElementFromPoint((root as Document | ShadowRoot), event.pageX, event.pageY) : null;
};

export interface ConfirmDialogOptions {
  okButtonLabel?: string;
  cancelButtonLabel?: string;
  jslogContext?: string;
}

function updateWidgetfocusWidgetForNode(node: Node|null): void {
  while (node) {
    if (Widget.get(node)) {
      break;
    }

    node = node.parentNodeOrShadowHost();
  }
  if (!node) {
    return;
  }

  let widget = Widget.get(node);
  while (widget?.parentWidget()) {
    const parentWidget = widget.parentWidget();
    if (!parentWidget) {
      break;
    }

    parentWidget.setDefaultFocusedChild(widget);
    widget = parentWidget;
  }
}

function focusChanged(event: Event): void {
  const target = event.target as HTMLElement;
  const document = target ? target.ownerDocument : null;
  const element = document ? deepActiveElement(document) : null;
  updateWidgetfocusWidgetForNode(element);
}

/**
 * Creates a new shadow DOM tree with the core styles and an optional list of
 * additional styles, and attaches it to the specified `element`.
 *
 * @param element the `Element` to attach the shadow DOM tree to.
 * @param options optional additional style sheets and options for `Element#attachShadow()`.
 * @returns the newly created `ShadowRoot`.
 * @see https://developer.mozilla.org/en-US/docs/Web/API/Element/attachShadow
 */
export function createShadowRootWithCoreStyles(element: Element, options?: {
  cssFile?: CSSInJS[]|CSSInJS,
  delegatesFocus?: boolean,
}): ShadowRoot {
  const cssFile = options?.cssFile;
  const delegatesFocus = options?.delegatesFocus;

  const shadowRoot = element.attachShadow({mode: 'open', delegatesFocus});
  appendStyle(shadowRoot, inspectorCommonStyles, Buttons.textButtonStyles);
  if (Array.isArray(cssFile)) {
    appendStyle(shadowRoot, ...cssFile);
  } else if (cssFile) {
    appendStyle(shadowRoot, cssFile);
  }
  shadowRoot.addEventListener('focus', focusChanged, true);
  return shadowRoot;
}

let cachedMeasuredScrollbarWidth: number|undefined;

export function resetMeasuredScrollbarWidthForTest(): void {
  cachedMeasuredScrollbarWidth = undefined;
}

export function measuredScrollbarWidth(document?: Document|null): number {
  if (typeof cachedMeasuredScrollbarWidth === 'number') {
    return cachedMeasuredScrollbarWidth;
  }
  if (!document) {
    return 16;
  }

  const scrollDiv = document.createElement('div');
  const innerDiv = document.createElement('div');
  scrollDiv.setAttribute('style', 'display: block; width: 100px; height: 100px; overflow: scroll;');
  innerDiv.setAttribute('style', 'height: 200px');
  scrollDiv.appendChild(innerDiv);
  document.body.appendChild(scrollDiv);
  cachedMeasuredScrollbarWidth = scrollDiv.offsetWidth - scrollDiv.clientWidth;
  document.body.removeChild(scrollDiv);
  return cachedMeasuredScrollbarWidth;
}

export interface PromotionDisplayState {
  displayCount: number;
  firstRegistered: number;
  featureInteractionCount: number;
}

const MAX_DISPLAY_COUNT = 10;
// 60 days in ms
const MAX_DURATION = 60 * 24 * 60 * 60 * 1000;
const MAX_INTERACTION_COUNT = 2;

export class PromotionManager {
  static #instance?: PromotionManager;

  static instance(): PromotionManager {
    if (!PromotionManager.#instance) {
      PromotionManager.#instance = new PromotionManager();
    }
    return PromotionManager.#instance;
  }

  private getPromotionDisplayState(id: string): PromotionDisplayState|null {
    const displayStateString = localStorage.getItem(id);
    return displayStateString ? JSON.parse(displayStateString) : null;
  }

  private setPromotionDisplayState(id: string, promotionDisplayState: PromotionDisplayState): void {
    localStorage.setItem(id, JSON.stringify(promotionDisplayState));
  }

  private registerPromotion(id: string): void {
    this.setPromotionDisplayState(id, {
      displayCount: 0,
      firstRegistered: Date.now(),
      featureInteractionCount: 0,
    });
  }

  private recordPromotionShown(id: string): void {
    const displayState = this.getPromotionDisplayState(id);
    if (!displayState) {
      throw new Error(`Cannot record promotion shown for unregistered promotion ${id}`);
    }
    this.setPromotionDisplayState(id, {
      ...displayState,
      displayCount: displayState.displayCount + 1,
    });
  }

  canShowPromotion(id: string): boolean {
    const displayState = this.getPromotionDisplayState(id);
    if (!displayState) {
      this.registerPromotion(id);
      return true;
    }
    return displayState.displayCount < MAX_DISPLAY_COUNT && Date.now() - displayState.firstRegistered < MAX_DURATION &&
        displayState.featureInteractionCount < MAX_INTERACTION_COUNT;
  }

  recordFeatureInteraction(id: string): void {
    const displayState = this.getPromotionDisplayState(id);
    if (!displayState) {
      throw new Error(`Cannot record feature interaction for unregistered promotion ${id}`);
    }
    this.setPromotionDisplayState(id, {
      ...displayState,
      featureInteractionCount: displayState.featureInteractionCount + 1,
    });
  }

  maybeShowPromotion(id: string): boolean {
    if (this.canShowPromotion(id)) {
      this.recordPromotionShown(id);
      return true;
    }
    return false;
  }
}

/**
 * Creates a Lit template for a `<div>` element with the localized text NEW
 * when the promotion should be shown.
 *
 * The element is automatically styled correctly, as long as the core styles (in
 * particular `inspectorCommon.css`) are injected into the current document or
 * shadow root.
 */
export function maybeCreateNewBadge(promotionId: string): Lit.TemplateResult|undefined {
  const promotionManager = PromotionManager.instance();
  if (promotionManager.maybeShowPromotion(promotionId)) {
    return html`<div class="new-badge" jslog=${VisualLogging.badge('new-badge')}>${i18nString(UIStrings.new)}</div>`;
  }
  return undefined;
}

export function bindToAction(actionName: string, options?: {disabled?: boolean}): ReturnType<typeof Directives.ref> {
  const action = ActionRegistry.instance().getAction(actionName);

  let setEnabled: (enabled: boolean) => void;
  let toggled: () => void;
  let longClickController: LongClickController|null = null;
  function actionEnabledChanged(event: Common.EventTarget.EventTargetEvent<boolean>): void {
    setEnabled(event.data);
  }

  return Directives.ref((e: Element|undefined) => {
    if (!e || !(e instanceof Buttons.Button.Button)) {
      action.removeEventListener(ActionRegistration.Events.ENABLED, actionEnabledChanged);
      action.removeEventListener(ActionRegistration.Events.TOGGLED, toggled);
      longClickController?.dispose();
      longClickController = null;
      return;
    }

    setEnabled = enabled => {
      e.disabled = Boolean(options?.disabled) || !enabled;
    };

    action.addEventListener(ActionRegistration.Events.ENABLED, actionEnabledChanged);

    const toggleable = action.toggleable();
    const title = action.title();
    const iconName = action.icon() ?? '';
    const jslogContext = e.hasAttribute('jslog') ? undefined : action.id();
    const toggledIconName = action.toggledIcon() ?? iconName;
    const toggleType = action.toggleWithRedColor() ? Buttons.Button.ToggleType.RED : Buttons.Button.ToggleType.PRIMARY;
    const hasContentChildren = Array.from(e.childNodes)
                                   .some(node => !(node instanceof Buttons.Button.Button) &&
                                             (node.nodeType !== Node.TEXT_NODE || Boolean(node.textContent?.trim())));

    const updateLongClickOptions = (): void => {
      const optionButtons = Array.from(e.querySelectorAll('devtools-button'));
      if (optionButtons.length > 0 && (!toggleable || action.toggled())) {
        if (!longClickController) {
          longClickController = new LongClickController(e, showOptions);
          e.longClickable = true;
        }
      } else if (longClickController) {
        longClickController.dispose();
        longClickController = null;
        e.longClickable = false;
      }
    };

    function showOptions(): void {
      if (!(e instanceof Buttons.Button.Button)) {
        return;
      }
      let buttons = [...e.querySelectorAll('devtools-button'), e];

      const document = e.ownerDocument;
      document.documentElement.addEventListener('mouseup', mouseUp, false);

      const optionsGlassPane = new GlassPane();
      optionsGlassPane.setPointerEventsBehavior(PointerEventsBehavior.BLOCKED_BY_GLASS_PANE);
      optionsGlassPane.show(document);
      const optionsBar = optionsGlassPane.contentElement.createChild('devtools-toolbar');
      optionsBar.floating = true;
      const buttonHeight = 26;

      const hostButtonPosition = e.boxInWindow().relativeToElement(GlassPane.container(document));
      const topNotBottom = hostButtonPosition.y + buttonHeight * buttons.length < document.documentElement.offsetHeight;

      if (topNotBottom) {
        buttons = buttons.reverse();
      }

      optionsBar.style.height = (buttonHeight * buttons.length) + 'px';
      if (topNotBottom) {
        optionsBar.style.top = (hostButtonPosition.y - 5) + 'px';
      } else {
        optionsBar.style.top = (hostButtonPosition.y - (buttonHeight * (buttons.length - 1)) - 6) + 'px';
      }
      optionsBar.style.left = (hostButtonPosition.x - 5) + 'px';

      const buttonClones: Buttons.Button.Button[] = [];
      for (const button of buttons) {
        const clone = button.cloneNode(false) as Buttons.Button.Button;
        clone.longClickable = false;
        clone.classList.add('toolbar-button');
        clone.addEventListener('mousemove', mouseOver, false);
        clone.addEventListener('mouseout', mouseOut, false);
        optionsBar.appendChild(clone);
        buttonClones.push(clone);
      }
      const hostButtonIndex = topNotBottom ? 0 : buttons.length - 1;
      buttonClones[hostButtonIndex].classList.add('emulate-active');

      function mouseOver(ev: Event): void {
        if ((ev as MouseEvent).which !== 1) {
          return;
        }
        if (ev.target instanceof HTMLElement) {
          const buttonElement = ev.target.enclosingNodeOrSelfWithClass('toolbar-button');
          buttonElement?.classList.add('emulate-active');
        }
      }

      function mouseOut(ev: Event): void {
        if ((ev as MouseEvent).which !== 1) {
          return;
        }
        if (ev.target instanceof HTMLElement) {
          const buttonElement = ev.target.enclosingNodeOrSelfWithClass('toolbar-button');
          buttonElement?.classList.remove('emulate-active');
        }
      }

      function mouseUp(ev: Event): void {
        if ((ev as MouseEvent).which !== 1) {
          return;
        }
        optionsGlassPane.hide();
        document.documentElement.removeEventListener('mouseup', mouseUp, false);

        for (let i = 0; i < buttonClones.length; ++i) {
          if (buttonClones[i].classList.contains('emulate-active')) {
            buttonClones[i].classList.remove('emulate-active');
            buttons[i].click();
            break;
          }
        }
      }
    }

    if (hasContentChildren) {
      e.jslogContext = jslogContext;
      updateLongClickOptions();
    } else if (toggleable) {
      toggled = () => {
        e.toggled = action.toggled();
        updateLongClickOptions();
        if (action.title()) {
          ARIAUtils.setLabel(e, action.title());
          e.accessibleLabel = action.title();
          Tooltip.installWithActionBinding(e, action.title(), action.id());
        }
      };
      action.addEventListener(ActionRegistration.Events.TOGGLED, toggled);
      e.data = {
        jslogContext,
        title,
        accessibleLabel: title,
        variant: Buttons.Button.Variant.ICON_TOGGLE,
        iconName,
        toggledIconName,
        toggleType,
        toggled: action.toggled(),
        toggleOnClick: false,
      };
      toggled();
    } else if (iconName) {
      e.data = {iconName, jslogContext, title, accessibleLabel: title, variant: Buttons.Button.Variant.ICON};
      if (title) {
        ARIAUtils.setLabel(e, title);
        Tooltip.installWithActionBinding(e, title, action.id());
      }
      updateLongClickOptions();
    } else {
      e.data = {jslogContext, title, accessibleLabel: title, variant: Buttons.Button.Variant.TEXT};
      if (title) {
        ARIAUtils.setLabel(e, title);
      }
      updateLongClickOptions();
    }
    setEnabled(action.enabled());
    e.onclick = () => action.execute();
  });
}

export const cloneCustomElement = <T extends HTMLElement>(element: T, deep?: boolean): T => {
  const clone = document.createElement(element.localName) as T;
  for (const attribute of element.attributes) {
    clone.setAttribute(attribute.name, attribute.value);
  }
  if (deep) {
    for (const child of element.childNodes) {
      clone.appendChild(child.cloneNode(deep));
    }
  }
  return clone;
};

class UIUtilsWidgetDirective extends WidgetUtils.WidgetDirective {
  #renderedElement?: HTMLElement;
  #lastWidgetClass?: unknown;
  #lastKey?: unknown;

  override update(part: Lit.Directive.Part, args: Parameters<this['render']>): unknown {
    const [widgetClass, widgetParams] = args;

    if (part.type === Lit.Directive.PartType.ELEMENT) {
      const element = (part as Lit.Directive.ElementPart).element as HTMLElement;
      this.#updateElementAndClones(element, widgetClass, widgetParams);
      return Lit.nothing;
    }

    if (part.type === Lit.Directive.PartType.CHILD) {
      let classChanged = false;
      if (this.#lastWidgetClass !== widgetClass) {
        this.#lastWidgetClass = widgetClass;
        const newKey =
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            WidgetUtils.Widget.isPrototypeOf(widgetClass as any) ? widgetClass : (widgetClass as any).toString();
        if (this.#lastKey !== newKey) {
          this.#lastKey = newKey;
          classChanged = true;
        }
      }

      if (!this.#renderedElement || classChanged) {
        // Initial render or class changed: cache the element
        this.#renderedElement = document.createElement('devtools-widget');
        this.#updateElementAndClones(this.#renderedElement, widgetClass, widgetParams);
        return this.#renderedElement;
      }
      // Subsequent updates: mutate cached element and its clones
      this.#updateElementAndClones(this.#renderedElement, widgetClass, widgetParams);
      return Lit.noChange;  // Prevent Lit from recreating the DOM node
    }

    return super.update(part, args);
  }

  #updateElementAndClones<F extends WidgetUtils.WidgetFactory<WidgetUtils.AnyWidget>,
                                    ParamKeys extends keyof WidgetUtils.InferWidgetTFromFactory<F>>(
      element: HTMLElement, widgetClass: F,
      widgetParams?: Pick<WidgetUtils.InferWidgetTFromFactory<F>, ParamKeys>&
      Partial<WidgetUtils.InferWidgetTFromFactory<F>>): void {
    const update = (el: HTMLElement): void => {
      const config = WidgetUtils.widgetConfig<F, ParamKeys>(widgetClass, widgetParams);
      const oldConfig = WidgetUtils.widgetConfigs.get(el);
      const widget = WidgetUtils.Widget.get(el);
      if (widget && config.widgetParams) {
        let needsUpdate = false;
        for (const key in config.widgetParams) {
          if (Object.prototype.hasOwnProperty.call(config.widgetParams, key) &&
              config.widgetParams[key] !== oldConfig?.widgetParams?.[key]) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (widget as any)[key] = config.widgetParams[key];
            needsUpdate = true;
          }
        }
        if (needsUpdate) {
          widget.requestUpdate();
        }
      }
      WidgetUtils.registerWidgetConfig(el, config);
    };

    update(element);
    for (const clone of HTMLElementWithLightDOMTemplate.getClones(element)) {
      update(clone as HTMLElement);
    }
  }
}

export class HTMLElementWithLightDOMTemplate extends HTMLElement {
  readonly #mutationObserver = new MutationObserver(this.#onChange.bind(this));
  #contentTemplate: HTMLTemplateElement|null = null;

  constructor() {
    super();
    this.#mutationObserver.observe(this, {childList: true, attributes: true, subtree: true, characterData: true});
  }

  static readonly #originalToClones = new WeakMap<Node, Set<WeakRef<Node>>>();
  static getClones(node: Node): Node[] {
    const cloneSet = this.#originalToClones.get(node);
    if (!cloneSet) {
      return [];
    }
    const clones: Node[] = [];
    for (const cloneRef of cloneSet) {
      const clone = cloneRef.deref();
      const root = clone?.getRootNode();
      if (clone && (root instanceof Document || root instanceof DocumentFragment)) {
        clones.push(clone);
      } else {
        cloneSet.delete(cloneRef);
      }
    }
    return clones;
  }

  static cloneNode(node: Node): Node {
    const clone = node.cloneNode(false);

    for (const child of node.childNodes) {
      clone.appendChild(HTMLElementWithLightDOMTemplate.cloneNode(child));
    }
    if (node instanceof Element && clone instanceof Element) {
      Lit.CustomDirectives.InterceptBindingDirective.setEventListeners(node, clone);
      const currentConfig = WidgetUtils.widgetConfigs.get(node as HTMLElement);
      if (currentConfig) {
        WidgetUtils.registerWidgetConfig(clone as HTMLElement, currentConfig);
      }
    }
    HTMLElementWithLightDOMTemplate.registerClone(node, clone);
    return clone;
  }

  /**
   * Declares `clone` as a rendered counterpart of `original`. `cloneNode` calls this for each
   * node it clones. Hosts call it for elements they render by other means, e.g. the tree calls
   * it for the list item that it creates for a `<li>` config element. Resolves `clonedRef`
   * directives bound to `original`.
   */
  static registerClone(original: Node, clone: Node): void {
    let cloneSet = HTMLElementWithLightDOMTemplate.#originalToClones.get(original);
    if (!cloneSet) {
      cloneSet = new Set();
      HTMLElementWithLightDOMTemplate.#originalToClones.set(original, cloneSet);
    }
    cloneSet.add(new WeakRef(clone));
    if (original instanceof Element && clone instanceof Element) {
      ClonedRefDirective.notifyCloned(original, clone);
    }
  }

  static patchLitTemplate(template: Lit.LitTemplate): void {
    const interceptingWrapper = Lit.Directive.directive(Lit.CustomDirectives.InterceptBindingDirective);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const patchingWrapper = <Args extends any[], R>(fn: (...args: Args) => R): ((...args: Args) => R) => {
      return function(this: unknown, ...args: Args): R {
        const result = fn.apply(this, args);
        return patchValue(result) as R;
      };
    };
    if (template === Lit.nothing) {
      return;
    }
    template.values = template.values.map(patchValue);

    function isLitTemplate(value: unknown): value is Lit.TemplateResult<1> {
      return Boolean(typeof value === 'object' && value && '_$litType$' in value && 'strings' in value &&
                     'values' in value && value['_$litType$'] === 1);
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    function isCallable(value: unknown): value is(...args: any[]) => any {
      // Native class constructors cannot be invoked without 'new', and we shouldn't attempt to wrap them.
      // Differentiate them from regular functions by checking their 'prototype' descriptor:
      // class constructors have a non-writable prototype, whereas regular functions have a writable prototype.
      return typeof value === 'function' && Object.getOwnPropertyDescriptor(value, 'prototype')?.writable !== false;
    }

    function patchValue(value: unknown): unknown {
      if (isCallable(value)) {
        try {
          return interceptingWrapper(value);
        } catch {
          return value;
        }
      }
      if (isLitTemplate(value)) {
        HTMLElementWithLightDOMTemplate.patchLitTemplate(value);
        return value;
      }
      if (Lit.isLitDirective(value)) {
        if (value['_$litDirective$'] === ClonedRefDirective) {
          return value;
        }
        if (value['_$litDirective$'] === WidgetUtils.WidgetDirective) {
          value['_$litDirective$'] = UIUtilsWidgetDirective;
        }
        for (let i = 0; i < value.values.length; i++) {
          const subvalue = value.values[i];
          if (isCallable(subvalue)) {
            value.values[i] = patchingWrapper(subvalue);
          } else {
            value.values[i] = patchValue(subvalue);
          }
        }
        return value;
      }
      if (Array.isArray(value) || value instanceof Iterator) {
        return value.map(patchValue);
      }

      return value;
    }
  }

  get templateRoot(): DocumentFragment|HTMLElement {
    return this.#contentTemplate?.content ?? this;
  }

  set template(template: Lit.LitTemplate) {
    if (!this.#contentTemplate) {
      for (const child of [...this.children]) {
        if (!child.hasAttribute('slot')) {
          child.remove();
        }
      }
      // Prepend so the template stays before any Lit ChildPart comment markers
      // that manage slotted light DOM children on this host.
      this.#contentTemplate = document.createElement('template');
      this.prepend(this.#contentTemplate);
      this.#mutationObserver.disconnect();
      this.#mutationObserver.observe(this.#contentTemplate.content,
                                     {childList: true, attributes: true, subtree: true, characterData: true});
    }
    HTMLElementWithLightDOMTemplate.patchLitTemplate(template);
    // eslint-disable-next-line @devtools/no-lit-render-outside-of-view
    render(template, this.#contentTemplate.content);
  }

  flushPendingMutationsForTesting(): void {
    const records = this.#mutationObserver.takeRecords();
    if (records.length > 0) {
      this.#onChange(records);
    }
  }

  #onChange(mutationList: MutationRecord[]): void {
    this.onChange(mutationList);
    const addedNodes = new Set<Node>();
    const removedNodes = new Set<Node>();
    for (let i = 0; i < mutationList.length; i++) {
      const mutation = mutationList[i];
      for (const node of mutation.addedNodes) {
        addedNodes.add(node);
      }
      for (const node of mutation.removedNodes) {
        removedNodes.add(node);
      }
    }
    if (removedNodes.size > 0) {
      this.removeNodes([...removedNodes]);
    }

    const finalAddedNodes = [...addedNodes].filter(n => this.templateRoot.contains(n));
    if (finalAddedNodes.length > 0) {
      this.addNodes(finalAddedNodes);
    }

    for (let i = 0; i < mutationList.length; i++) {
      const mutation = mutationList[i];
      this.updateNode(mutation.target, mutation.attributeName);
    }
  }

  protected onChange(_mutationList: MutationRecord[]): void {
  }

  protected updateNode(_node: Node, _attributeName: string|null): void {
  }

  protected addNodes(_nodes: NodeList|Node[]): void {
  }

  protected removeNodes(_nodes: NodeList|Node[]): void {
  }

  static findCorrespondingElement(sourceElement: Element, sourceRootElement: Element,
                                  targetRootElement: Element): Element|null {
    let currentElement = sourceElement;
    const childIndexesOnPathToRoot: number[] = [];
    while (currentElement.parentElement && currentElement !== sourceRootElement) {
      let childIndex = 0;
      let sibling = currentElement.previousElementSibling;
      while (sibling) {
        childIndex++;
        sibling = sibling.previousElementSibling;
      }
      childIndexesOnPathToRoot.push(childIndex);
      currentElement = currentElement.parentElement;
    }
    if (currentElement !== sourceRootElement) {
      return null;
    }
    let targetElement: Element|null = targetRootElement;
    for (const index of childIndexesOnPathToRoot.reverse()) {
      targetElement = targetElement?.children[index] ?? null;
    }
    return targetElement;
  }
}

interface MutableRef {
  value?: Element;
}

class ClonedRefDirective extends Lit.AsyncDirective.AsyncDirective {
  // The template elements that have a connected directive. `registerClone` notifies only those.
  static readonly #directivesByElement = new WeakMap<Element, Set<ClonedRefDirective>>();

  #templateElement?: Element;
  #ref?: Lit.Directives.RefOrCallback;
  #lastElement?: WeakRef<Element>;

  constructor(partInfo: Lit.AsyncDirective.PartInfo) {
    super(partInfo);
    if (partInfo.type !== Lit.AsyncDirective.PartType.ELEMENT) {
      throw new Error('The `clonedRef` directive must be bound to an element.');
    }
  }

  /** Called by `HTMLElementWithLightDOMTemplate.registerClone`. Returns at once if no directive is bound. */
  static notifyCloned(templateElement: Element, clone: Element): void {
    const directives = ClonedRefDirective.#directivesByElement.get(templateElement);
    if (!directives) {
      return;
    }
    for (const directive of directives) {
      directive.#setElement(clone);
    }
  }

  render(_ref?: Lit.Directives.RefOrCallback): typeof Lit.nothing {
    return Lit.nothing;
  }

  override update(part: Lit.AsyncDirective.ElementPart, [ref]: Parameters<this['render']>): typeof Lit.nothing {
    if (this.#templateElement !== part.element) {
      this.#untrackTemplateElement();
      this.#templateElement = part.element;
      this.#trackTemplateElement();
    }
    if (ref !== this.#ref) {
      this.#setElement(undefined);
      this.#ref = ref;
    }
    if (this.#lastElement?.deref() === undefined) {
      // Bound after the host made the clone: resolve at once.
      this.#setElement(this.#currentClone());
    }
    return Lit.nothing;
  }

  /** The newest live clone of the template element, for a directive bound after the clone was made. */
  #currentClone(): Element|undefined {
    if (!this.#templateElement) {
      return undefined;
    }
    const clones = HTMLElementWithLightDOMTemplate.getClones(this.#templateElement);
    for (let i = clones.length - 1; i >= 0; --i) {
      const clone = clones[i];
      if (clone instanceof Element) {
        return clone;
      }
    }
    return undefined;
  }

  #setElement(element: Element|undefined): void {
    const ref = this.#ref;
    if (!ref) {
      return;
    }
    const previous = this.#lastElement?.deref();
    this.#lastElement = element ? new WeakRef(element) : undefined;
    if (typeof ref === 'function') {
      if (previous === element) {
        return;
      }
      if (previous !== undefined) {
        ref(undefined);
      }
      if (element !== undefined) {
        ref(element);
      }
    } else if (ref.value !== element) {
      const mutableRef: MutableRef = ref;
      mutableRef.value = element;
    }
  }

  #trackTemplateElement(): void {
    if (!this.#templateElement) {
      return;
    }
    const directives = ClonedRefDirective.#directivesByElement;
    Platform.MapUtilities.getWithDefault(directives, this.#templateElement, () => new Set()).add(this);
  }

  #untrackTemplateElement(): void {
    if (this.#templateElement) {
      ClonedRefDirective.#directivesByElement.get(this.#templateElement)?.delete(this);
    }
  }

  protected override disconnected(): void {
    this.#untrackTemplateElement();
    this.#setElement(undefined);
  }

  protected override reconnected(): void {
    this.#trackTemplateElement();
    this.#setElement(this.#currentClone());
  }
}

/**
 * Sets a `Ref` object or calls a ref callback with the live element that a light DOM template host
 * rendered for the bound template element (see `HTMLElementWithLightDOMTemplate.registerClone`).
 * Resolves when the host registers the clone, or at once if the clone already exists. Calls a
 * callback with `undefined` before a new element and when the directive disconnects. Does not
 * resolve in standard `render()` calls that do not clone template elements.
 */
export const clonedRef: (_ref?: Lit.Directives.RefOrCallback) =>
    Lit.AsyncDirective.DirectiveResult<typeof ClonedRefDirective> = Lit.AsyncDirective.directive(ClonedRefDirective);

/**
 * @param text Text to copy to clipboard
 * @param alert Message to send for a11y only required if there
 * were other UI changes that visually indicated this copy happened.
 */
export function copyTextToClipboard(text: string, alert?: string): void {
  Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(text);
  if (alert) {
    ARIAUtils.LiveAnnouncer.alert(alert);
  }
}

export function getDevToolsBoundingElement(): HTMLElement {
  return InspectorView.maybeGetInspectorViewInstance()?.element || document.body;
}

/**
 * @deprecated Prefer {@link bindToSetting} as this function leaks the checkbox via the setting listener.
 */
export const bindCheckbox = function(input: CheckboxLabel, setting: Common.Settings.Setting<boolean>,
                                     metric?: UserMetricOptions): void {
  const {setValue} = bindCheckboxImpl(input, setting.set.bind(setting), metric);
  setting.addChangeListener(event => setValue(event.data));
  setValue(setting.get());
};

export const bindCheckboxImpl = function(input: CheckboxLabel, apply: (value: boolean) => void,
                                         metric?: UserMetricOptions): {
  setValue: (value: boolean) => void,
  cleanup: () => void,
} {
  input.addEventListener('change', onInputChanged, false);

  function onInputChanged(): void {
    apply(input.checked);

    if (input.checked && metric?.enable) {
      Host.userMetrics.actionTaken(metric.enable);
    }

    if (!input.checked && metric?.disable) {
      Host.userMetrics.actionTaken(metric.disable);
    }

    if (metric?.toggle) {
      Host.userMetrics.actionTaken(metric.toggle);
    }
  }

  return {
    setValue(value: boolean): void {
      if (value !== input.checked) {
        input.checked = value;
      }
    },
    cleanup(): void {
      input.removeEventListener('change', onInputChanged, false);
    },
  };
};

export type BindToSettingOpts = ((newSettingValue: string) => boolean)|{
  validator?: (newSettingValue: string) => boolean,
  jslog?: boolean,
};
export const bindToSetting =
    (setting: Common.Settings.Setting<boolean|string>|Common.Settings.RegExpSetting,
     optionsOrValidator?: BindToSettingOpts): ReturnType<typeof Directives.ref> => {

      let stringValidator: ((newSettingValue: string) => boolean)|undefined;
      let jslog = true;
      if (typeof optionsOrValidator === 'function') {
        stringValidator = optionsOrValidator;
      } else if (optionsOrValidator) {
        stringValidator = optionsOrValidator.validator;
        if (optionsOrValidator.jslog !== undefined) {
          jslog = optionsOrValidator.jslog;
        }
      }

      // We can't use `setValue` as the change listener directly, otherwise we won't
      // be able to remove it again.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let setValue: (value: any) => void;
      let cleanup: (() => void)|undefined;
      function settingChanged(): void {
        setValue(setting.get());
      }

      if (setting.type() === Common.Settings.SettingType.BOOLEAN || typeof setting.defaultValue === 'boolean') {
        return Directives.ref(e => {
          if (e === undefined) {
            setting.removeChangeListener(settingChanged);
            cleanup?.();
            cleanup = undefined;
            return;
          }
          if (jslog) {
            const isButton = e instanceof Buttons.Button.Button;
            const jslogBuilder = VisualLogging.toggle(setting.name).track(isButton ? {click: true} : {change: true});
            e.setAttribute('jslog', jslogBuilder.toString());
          }

          setting.addChangeListener(settingChanged);

          if (e instanceof Buttons.Button.Button) {
            const clickListener = (): void => {
              (setting as Common.Settings.Setting<boolean>).set(!setting.get());
            };
            e.addEventListener('click', clickListener);
            cleanup = () => {
              e.removeEventListener('click', clickListener);
            };
            setValue = (value: boolean): void => {
              e.toggled = value;
            };
          } else {
            ({setValue, cleanup} =
                 bindCheckboxImpl(e as CheckboxLabel, (setting as Common.Settings.Setting<boolean>).set.bind(setting)));
          }
          setValue(setting.get());
        });
      }

      const jslogBuilder = jslog ? VisualLogging.toggle(setting.name).track({change: true}) : null;

      if (setting.type() === Common.Settings.SettingType.REGEX || setting instanceof Common.Settings.RegExpSetting) {
        return Directives.ref(e => {
          if (e === undefined) {
            setting.removeChangeListener(settingChanged);
            cleanup?.();
            cleanup = undefined;
            return;
          }

          if (jslogBuilder) {
            e.setAttribute('jslog', jslogBuilder.toString());
          }
          setting.addChangeListener(settingChanged);
          ({setValue, cleanup} = bindInput(e as HTMLInputElement, setting.set.bind(setting), (value: string) => {
             try {
               new RegExp(value);
               return true;
             } catch {
               return false;
             }
           }, /* numeric */ false));
          setValue(setting.get());
        });
      }

      if (setting.type() === Common.Settings.SettingType.ENUM || typeof setting.defaultValue === 'string') {
        return Directives.ref(e => {
          if (e === undefined) {
            setting.removeChangeListener(settingChanged);
            cleanup?.();
            cleanup = undefined;
            return;
          }

          if (e instanceof HTMLSelectElement) {
            if (jslog) {
              e.setAttribute('jslog', VisualLogging.dropDown(setting.name).track({change: true}).toString());
            }
            setting.addChangeListener(settingChanged);
            const changeListener = (): void => {
              setting.set(e.value);
            };
            e.addEventListener('change', changeListener);
            cleanup = () => {
              e.removeEventListener('change', changeListener);
            };
            setValue = (value: unknown): void => {
              e.value = String(value);
            };
            setValue(setting.get());
            return;
          }

          if (jslogBuilder) {
            e.setAttribute('jslog', jslogBuilder.toString());
          }
          setting.addChangeListener(settingChanged);
          ({setValue, cleanup} = bindInput(e as HTMLInputElement, setting.set.bind(setting),
                                           stringValidator ?? (() => true), /* numeric */ false));
          setValue(setting.get());
        });
      }

      throw new Error(`Cannot infer type for setting  '${setting.name}'`);
    };

/**
 * Track toggle action as a whole or
 * track on and off action separately.
 */
export interface UserMetricOptions {
  toggle?: Host.UserMetrics.Action;
  enable?: Host.UserMetrics.Action;
  disable?: Host.UserMetrics.Action;
}

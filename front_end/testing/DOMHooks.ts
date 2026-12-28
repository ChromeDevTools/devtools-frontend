// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as Platform from '../core/platform/platform.js';
import type * as Foundation from '../foundation/foundation.js';
import * as TextEditor from '../ui/components/text_editor/text_editor.js';
import * as UI from '../ui/legacy/legacy.js';

import {raf, removeChildren, setColorScheme, TEST_CONTAINER_ID} from './DOMHelpers.js';
import {TestUniverse} from './TestUniverse.js';

const documentBodyElements = new Set<Element>();
let customTestUniverse: Foundation.Universe.Universe = new TestUniverse();
let globalDOMStateBeforeTest: GlobalDOMState|null = null;

export function setTestUniverseForWidgets(universe: Foundation.Universe.Universe): void {
  customTestUniverse = universe;
}

function resetTestUniverseForWidgets(): void {
  customTestUniverse = new TestUniverse();
}

function removeElementOrWidget(node: Node, parent = document.body) {
  const widget = UI.Widget.Widget.get(node);
  if (widget) {
    widget.detach();
  } else {
    parent.removeChild(node);
  }
}

/**
 * If a widget creates a glass pane, it can get orphaned and not cleaned up correctly.
 */
function removeGlassPanes() {
  while (UI.Dialog.Dialog.hasInstance()) {
    UI.Dialog.Dialog.getInstance()?.hide();
  }
  for (const pane of document.body.querySelectorAll('[data-devtools-glass-pane]')) {
    removeElementOrWidget(pane);
  }
}
/**
 * If a text editor is created we create a special parent for the tooltip
 * This does not get cleared after render, but it's internals do.
 * So we need to manually remove it
 */
function removeTextEditorTooltip() {
  TextEditor.Config.removeTooltipHost();
}

function removeAnnouncer() {
  UI.ARIAUtils.LiveAnnouncer.removeAnnouncerElements(document.body);
}

/**
 * Completely cleans out the test DOM to ensure it's empty for the next test run.
 * This is run automatically between tests - you should not be manually calling this yourself.
 **/
export const cleanTestDOM = (testName = ''): void => {
  resetTestUniverseForWidgets();
  // `inspectorCommon.css` makes <body> the scroll container, so focus or
  // autofocus during a test can scroll it. Reset it before removing the test
  // container: once <body> has no overflow, setting `scrollTop` or `scrollLeft`
  // is a no-op and the old offset returns when the next test renders tall or
  // wide content.
  document.body.scrollTop = 0;
  document.body.scrollLeft = 0;
  const previousContainer = document.getElementById(TEST_CONTAINER_ID);
  if (previousContainer) {
    removeChildren(previousContainer);
    previousContainer.remove();
  }
  removeGlassPanes();
  removeTextEditorTooltip();
  removeAnnouncer();
  Platform.HostRuntime.HOST_RUNTIME.removeCSSEvaluationElement();
  UI.UIUtils.resetElementsBeingEditedForTest();
  // Verify that nothing was left behind
  for (const child of document.body.children) {
    if (!documentBodyElements.has(child)) {
      console.error(`Test "${testName}" left DOM in document.body:`);
      console.error(child);
    }
  }
};

interface GlobalDOMState {
  readonly bodyAttributes: ReadonlyMap<string, string>;
  readonly rootAttributes: ReadonlyMap<string, string>;
  readonly headChildren: readonly Element[];
  readonly adoptedSheets: readonly CSSStyleSheet[];
}

function attributesOf(element: Element): Map<string, string> {
  return new Map(Array.from(element.attributes, attribute => [attribute.name, attribute.value]));
}

function sameElements<T>(a: ArrayLike<T>, b: readonly T[]): boolean {
  return a.length === b.length && b.every((item, index) => a[index] === item);
}

function classesOf(attributes: ReadonlyMap<string, string>): Set<string> {
  return new Set((attributes.get('class') ?? '').split(/\s+/).filter(Boolean));
}

/**
 * Setting and then clearing an inline style leaves an empty `style` attribute
 * behind. It has no effect, so treat it as if the attribute was absent.
 */
function attributeValue(attributes: ReadonlyMap<string, string>, name: string): string|undefined {
  const value = attributes.get(name);
  return name === 'style' && value?.trim() === '' ? undefined : value;
}

function describeAttributeChanges(tag: string, before: ReadonlyMap<string, string>, element: Element): string[] {
  const after = attributesOf(element);
  const changes: string[] = [];

  const oldClasses = classesOf(before);
  const newClasses = classesOf(after);
  for (const className of newClasses.difference(oldClasses)) {
    changes.push(`${tag} has the new class "${className}"`);
  }
  for (const className of oldClasses.difference(newClasses)) {
    changes.push(`${tag} lost the class "${className}"`);
  }

  for (const name of new Set([...before.keys(), ...after.keys()])) {
    if (name === 'class') {
      continue;
    }
    const oldValue = attributeValue(before, name);
    const newValue = attributeValue(after, name);
    if (oldValue === newValue) {
      continue;
    }
    if (oldValue === undefined) {
      changes.push(`${tag} has the new attribute ${name}="${newValue}"`);
    } else if (newValue === undefined) {
      changes.push(`${tag} lost the attribute ${name}="${oldValue}"`);
    } else {
      changes.push(`${tag} attribute ${name} changed from "${oldValue}" to "${newValue}"`);
    }
  }
  return changes;
}

function describeHeadChanges(before: readonly Element[]): string[] {
  const oldChildren = new Set(before);
  const newChildren = new Set(document.head.children);
  const changes = [
    ...[...newChildren.difference(oldChildren)].map(element => `<head> has a new <${element.localName}> element`),
    ...[...oldChildren.difference(newChildren)].map(element => `<head> lost a <${element.localName}> element`),
  ];
  if (changes.length === 0 && !sameElements(document.head.children, before)) {
    changes.push('<head> children changed order');
  }
  return changes;
}

function describeStyleSheetChanges(before: readonly CSSStyleSheet[]): string[] {
  // eslint-disable-next-line @devtools/no-adopted-style-sheets
  const current = document.adoptedStyleSheets;
  const oldSheets = new Set(before);
  const newSheets = new Set(current);
  const added = newSheets.difference(oldSheets).size;
  const removed = oldSheets.difference(newSheets).size;
  const changes: string[] = [];
  if (added > 0) {
    changes.push(`document.adoptedStyleSheets has ${added} new style ${added === 1 ? 'sheet' : 'sheets'}`);
  }
  if (removed > 0) {
    changes.push(`document.adoptedStyleSheets lost ${removed} style ${removed === 1 ? 'sheet' : 'sheets'}`);
  }
  if (changes.length === 0 && !sameElements(current, before)) {
    changes.push('document.adoptedStyleSheets changed order or duplicates');
  }
  return changes;
}

function restoreAttributes(element: Element, before: ReadonlyMap<string, string>): void {
  for (const {name} of [...element.attributes]) {
    if (!before.has(name)) {
      element.removeAttribute(name);
    }
  }
  for (const [name, value] of before) {
    if (element.getAttribute(name) !== value) {
      element.setAttribute(name, value);
    }
  }
}

/**
 * Resets the state of the shared document that the harness owns, so that tests
 * do not have to and cannot leak it.
 */
function resetHarnessOwnedDOMState(): void {
  // Tests are run in light mode by default.
  setColorScheme('light');
  // `UI.UIUtils.initializeUIUtils()` marks the body as inactive when the window
  // has no focus. Whether it has focus depends on the tests that ran before.
  document.body.classList.remove('inactive');
}

/**
 * Remembers the state of the shared document that emptying the test container
 * does not reset. Call this once the document is ready for the test.
 *
 * This first resets the state that the harness owns, so that the snapshot never
 * has it. `restoreGlobalDOMStateAfterTest()` resets that state before it
 * compares, and would otherwise report it as lost.
 **/
export const snapshotGlobalDOMState = (): void => {
  resetHarnessOwnedDOMState();
  globalDOMStateBeforeTest = {
    bodyAttributes: attributesOf(document.body),
    rootAttributes: attributesOf(document.documentElement),
    headChildren: [...document.head.children],
    // eslint-disable-next-line @devtools/no-adopted-style-sheets
    adoptedSheets: [...document.adoptedStyleSheets],
  };
};

/**
 * Puts the shared document back into the state that `snapshotGlobalDOMState()`
 * remembered, leaving unchanged elements and style sheets alone so style sheets
 * are not loaded or parsed again.
 *
 * @returns a description of each change that the test left behind.
 **/
export const restoreGlobalDOMStateAfterTest = (): string[] => {
  const before = globalDOMStateBeforeTest;
  globalDOMStateBeforeTest = null;
  if (!before) {
    return [];
  }
  resetHarnessOwnedDOMState();
  const changes = [
    ...describeAttributeChanges('<body>', before.bodyAttributes, document.body),
    ...describeAttributeChanges('<html>', before.rootAttributes, document.documentElement),
    ...describeHeadChanges(before.headChildren),
    ...describeStyleSheetChanges(before.adoptedSheets),
  ];

  restoreAttributes(document.body, before.bodyAttributes);
  restoreAttributes(document.documentElement, before.rootAttributes);

  const oldChildren = new Set(before.headChildren);
  for (const element of [...document.head.children]) {
    if (!oldChildren.has(element)) {
      element.remove();
    }
  }
  for (const [index, element] of before.headChildren.entries()) {
    if (document.head.children[index] !== element) {
      document.head.insertBefore(element, document.head.children[index] ?? null);
    }
  }

  // eslint-disable-next-line @devtools/no-adopted-style-sheets
  if (!sameElements(document.adoptedStyleSheets, before.adoptedSheets)) {
    // eslint-disable-next-line @devtools/no-adopted-style-sheets
    document.adoptedStyleSheets = [...before.adoptedSheets];
  }
  return changes;
};

/**
 * Sets up the DOM for testing,
 * If not clean logs an error and cleans itself
 **/
export const setupTestDOM = async (): Promise<void> => {
  for (const child of document.body.children) {
    documentBodyElements.add(child);
  }
  const previousContainer = document.getElementById(TEST_CONTAINER_ID);
  if (previousContainer) {
    // This should not be reachable, unless the
    // AfterEach hook fails before cleaning the DOM.
    // Clean it here and report
    console.error('Non clean test state found!');
    cleanTestDOM();
    await raf();
  }
  resetHarnessOwnedDOMState();
  const newContainer = document.createElement('div');
  newContainer.id = TEST_CONTAINER_ID;
  newContainer.addEventListener(UI.UniverseRequestEvent.UniverseRequestEvent.eventName, (event: Event) => {
    (event as UI.UniverseRequestEvent.UniverseRequestEvent).universe = customTestUniverse;
    event.stopPropagation();
  });

  // eslint-disable-next-line @devtools/no-document-body-mutation
  document.body.appendChild(newContainer);
};

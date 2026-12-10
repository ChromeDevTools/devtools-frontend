// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

/**
 * These helpers are designed to be used when testing components or other code that renders into the DOM.
 * By using these helpers we ensure the DOM is correctly cleaned between test runs.
 *
 * Note that `resetTestDOM` is automatically run before each test (see `test_setup.ts`).
 **/

import {assert} from 'chai';

import type * as Platform from '../core/platform/platform.js';
import * as Buttons from '../ui/components/buttons/buttons.js';
import type * as NodeText from '../ui/components/node_text/node_text.js';
import * as UI from '../ui/legacy/legacy.js';

import {type A11yAuditOptions, assertNoAxeViolations, requestA11yAudit} from './AxeHelpers.js';
import {checkForPendingActivity} from './TrackAsyncOperations.js';

export const TEST_CONTAINER_ID = '__devtools-test-container-id';
export {setTestUniverseForWidgets} from './DOMHooks.js';

interface RenderOptions {
  allowMultipleChildren?: boolean;
  /**
   * Injects standard Inspector and text button stylesheets into the test DOM.
   * This is typically needed for testing legacy components or widget wrappers that do
   * not use Shadow DOM and instead rely on global stylesheets.
   */
  includeCommonStyles?: boolean;
  /**
   * Additional stylesheets to inject into the test DOM container. Use this to supply
   * component-specific stylesheet strings during DOM/screenshot testing.
   */
  extraStyles?: CSSInJS[];
  /**
   * Sets the width of the test DOM container.
   */
  width?: string|number;
  /**
   * Sets the height of the test DOM container.
   */
  height?: string|number;
  /**
   * Audits the test DOM with axe before teardown, after the test passes, even when
   * `./dt test --audit-a11y` is not set. Pass options to enable or disable extra axe rules.
   */
  auditA11y?: boolean|A11yAuditOptions;
}

/**
 * Renders a given element into the DOM. By default it will error if it finds an element already rendered but this can be controlled via the options.
 **/
export function renderElementIntoDOM<E extends Node|UI.Widget.AnyWidget>(
    element: E, renderOptions: RenderOptions = {}): E {
  const container = document.getElementById(TEST_CONTAINER_ID);

  if (!container) {
    throw new Error(`renderElementIntoDOM expects to find ${TEST_CONTAINER_ID}`);
  }

  const allowMultipleChildren = Boolean(renderOptions.allowMultipleChildren);

  if (container.childNodes.length !== 0 && !allowMultipleChildren) {
    throw new Error(`renderElementIntoDOM expects the container to be empty ${container.innerHTML}`);
  }
  if (renderOptions.includeCommonStyles) {
    container.appendChild(document.createElement('style')).textContent = UI.inspectorCommonStyles;
    container.appendChild(document.createElement('style')).textContent = Buttons.textButtonStyles;
  }
  if (renderOptions.extraStyles) {
    for (const style of renderOptions.extraStyles) {
      container.appendChild(document.createElement('style')).textContent = style;
    }
  }
  if (renderOptions.width !== undefined) {
    container.style.width = typeof renderOptions.width === 'number' ? `${renderOptions.width}px` : renderOptions.width;
  }
  if (renderOptions.height !== undefined) {
    container.style.height =
        typeof renderOptions.height === 'number' ? `${renderOptions.height}px` : renderOptions.height;
    container.style.display = 'flex';
    container.style.flexDirection = 'column';
  }
  if (renderOptions.auditA11y) {
    requestA11yAudit(renderOptions.auditA11y === true ? {} : renderOptions.auditA11y);
  }
  if (element instanceof Node) {
    container.appendChild(element);
  } else {
    element.markAsRoot();
    element.show(container);
  }
  return element;
}

/**
 * Runs axe on the test container and on any open glass panes (dialogs, popovers) and throws if
 * it finds violations. The root `afterEach` hook calls this before teardown for
 * `./dt test --audit-a11y` and for `renderElementIntoDOM(el, {auditA11y: true})`.
 */
export async function assertTestDOMIsAccessible(options: A11yAuditOptions = {}): Promise<void> {
  const roots: Element[] = [];
  const container = document.getElementById(TEST_CONTAINER_ID);
  // Tests that render nothing (or already cleaned up) have nothing to audit.
  if (container && container.childElementCount > 0) {
    roots.push(container);
  }
  roots.push(...document.body.querySelectorAll('[data-devtools-glass-pane]'));
  await assertNoAxeViolations(roots, options);
}

export function removeChildren(node: Node): void {
  while (true) {
    const {firstChild} = node;
    if (firstChild === null) {
      break;
    }
    const widget = UI.Widget.Widget.get(firstChild);
    if (widget) {
      // Child is a widget, so we have to use the Widget system to remove it from the DOM.
      widget.detach(/* overrideHideOnDetach= */ true);
      continue;
    }
    // For regular children, recursively remove their children, since some of them
    // might be widgets, and only afterwards remove the child from the current node.
    removeChildren(firstChild);
    node.removeChild(firstChild);
  }
}

/**
 * Asserts that all elements of `nodeList` are at least of type `T`.
 */
export function assertElements<T extends Element>(
    nodeList: NodeListOf<Element>,
    elementClass: Platform.Constructor.Constructor<T>): asserts nodeList is NodeListOf<T> {
  nodeList.forEach(e => assert.instanceOf(e, elementClass));
}

export function getElementWithinComponent<T extends HTMLElement, V extends Element>(
    component: T, selector: string, elementClass: Platform.Constructor.Constructor<V>): V {
  assert.isNotNull(component.shadowRoot);
  const element = component.shadowRoot.querySelector(selector);
  assert.instanceOf(element, elementClass);
  return element;
}

export function getElementsWithinComponent<T extends HTMLElement, V extends Element>(
    component: T, selector: string, elementClass: Platform.Constructor.Constructor<V>): NodeListOf<V> {
  assert.isNotNull(component.shadowRoot);
  const elements = component.shadowRoot.querySelectorAll(selector);
  assertElements(elements, elementClass);
  return elements;
}

/* Waits for the given element to have a scrollLeft property of at least desiredScrollLeft */
export function waitForScrollLeft<T extends Element>(element: T, desiredScrollLeft: number): Promise<void> {
  let lastScrollLeft = -1;
  let scrollLeftTimeout: number|null = null;

  const timeBetweenPolls = 50;

  return new Promise(resolve => {
    const pollForScrollLeft = () => {
      const newScrollLeft = element.scrollLeft;
      // If we get the same scroll value twice in a row, and it's at least what
      // we want, we're done!
      if (lastScrollLeft === newScrollLeft && newScrollLeft >= desiredScrollLeft) {
        if (scrollLeftTimeout) {
          window.clearTimeout(scrollLeftTimeout);
        }
        resolve();
        return;
      }

      lastScrollLeft = newScrollLeft;
      scrollLeftTimeout = window.setTimeout(pollForScrollLeft, timeBetweenPolls);
    };

    window.setTimeout(pollForScrollLeft, timeBetweenPolls);
  });
}

/**
 * Dispatches a mouse click event.
 */
export function dispatchClickEvent<T extends Element>(element: T, options: MouseEventInit = {}): void {
  const clickEvent = new MouseEvent('click', options);
  element.dispatchEvent(clickEvent);
}

export function dispatchMouseUpEvent<T extends Element>(element: T, options: MouseEventInit = {}): void {
  const clickEvent = new MouseEvent('mouseup', options);
  element.dispatchEvent(clickEvent);
}

export function dispatchBlurEvent<T extends Element>(element: T, options: FocusEventInit = {}): void {
  const focusEvent = new FocusEvent('blur', options);
  element.dispatchEvent(focusEvent);
}

export function dispatchFocusEvent<T extends Element>(element: T, options: FocusEventInit = {}): void {
  const focusEvent = new FocusEvent('focus', options);
  element.dispatchEvent(focusEvent);
}

export function dispatchFocusOutEvent<T extends Element>(element: T, options: FocusEventInit = {}): void {
  const focusEvent = new FocusEvent('focusout', options);
  element.dispatchEvent(focusEvent);
}

/**
 * Dispatches a keydown event. Errors if the event was not dispatched successfully.
 */
export function dispatchKeyDownEvent<T extends Element>(element: T, options: KeyboardEventInit = {}): void {
  const clickEvent = new KeyboardEvent('keydown', options);
  const success = element.dispatchEvent(clickEvent);
  assert.isOk(success, 'Failed to trigger keydown event successfully.');
}

export function dispatchInputEvent<T extends Element>(element: T, options: InputEventInit = {}): void {
  const inputEvent = new InputEvent('input', options);
  element.dispatchEvent(inputEvent);
}

/**
 * Dispatches a mouse over event.
 */
export function dispatchMouseOverEvent<T extends Element>(element: T, options: MouseEventInit = {}): void {
  const moveEvent = new MouseEvent('mouseover', options);
  element.dispatchEvent(moveEvent);
}
/**
 * Dispatches a mouse out event.
 */
export function dispatchMouseOutEvent<T extends Element>(element: T, options: MouseEventInit = {}): void {
  const moveEvent = new MouseEvent('mouseout', options);
  element.dispatchEvent(moveEvent);
}

/**
 * Dispatches a mouse move event.
 */
export function dispatchMouseMoveEvent<T extends Element>(element: T, options: MouseEventInit = {}): void {
  const moveEvent = new MouseEvent('mousemove', options);
  element.dispatchEvent(moveEvent);
}

/**
 * Dispatches a mouse leave event.
 */
export function dispatchMouseLeaveEvent<T extends Element>(element: T, options: MouseEventInit = {}): void {
  const leaveEvent = new MouseEvent('mouseleave', options);
  element.dispatchEvent(leaveEvent);
}

/**
 * Dispatches a clipboard copy event.
 */
export function dispatchCopyEvent<T extends Element>(element: T, options: ClipboardEventInit = {}): void {
  const copyEvent = new ClipboardEvent('copy', options);
  element.dispatchEvent(copyEvent);
}

/**
 * Dispatches a clipboard paste event.
 */
export function dispatchPasteEvent<T extends Element>(element: T, options: ClipboardEventInit = {}): void {
  const pasteEvent = new ClipboardEvent('paste', options);
  element.dispatchEvent(pasteEvent);
}

/**
 * Listens to an event of an element and returns a Promise that resolves to the
 * specified event type.
 */
export function getEventPromise<T extends Event>(element: EventTarget, eventName: string): Promise<T> {
  return new Promise<T>(resolve => {
    element.addEventListener(eventName, (event: Event) => {
      resolve(event as T);
    }, {once: true});
  });
}

export async function doubleRaf(): Promise<number> {
  return await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

export async function raf(): Promise<number> {
  return await new Promise(resolve => requestAnimationFrame(resolve));
}

/**
 * It's useful to use innerHTML in the tests to have full confidence in the
 * renderer output, but Lit uses comment nodes to split dynamic from
 * static parts of a template, and we don't want our tests full of noise
 * from those.
 */
export function stripLitHtmlCommentNodes(text: string): string {
  /**
   * Lit comments take the form of:
   * <!--?lit$1234?--> or:
   * <!--?-->
   * <!---->
   * And this regex matches all of them.
   */
  return text.replaceAll(/<!--(\?)?(lit\$[0-9]+\$)?-->/g, '');
}

/**
 * Returns an array of textContents.
 * Multiple consecutive newLine and space characters are removed.
 */
export function getCleanTextContentFromElements(el: ShadowRoot|HTMLElement, selector: string): string[] {
  const elements = Array.from(el.querySelectorAll(selector));
  return elements.map(element => {
    return ((element instanceof HTMLElement ? element.innerText : element.textContent) ?? '')
        .trim()
        .replace(/[ \n]{2,}/g, ' ');
  });
}

/**
 * Returns the text content for the first element matching the given `selector` within the provided `el`.
 * Will error if no element is found matching the selector.
 */
export function getCleanTextContentFromSingleElement(el: ShadowRoot|HTMLElement, selector: string): string {
  const element = el.querySelector(selector);
  assert.isOk(element, `Could not find element with selector ${selector}`);
  return element.textContent ? cleanTextContent(element.textContent) : '';
}

export function cleanTextContent(input: string): string {
  return input.trim().replace(/[ \n]{2,}/g, ' ');
}

export function assertNodeTextContent(component: NodeText.NodeText.NodeText, expectedContent: string): void {
  assert.isNotNull(component.shadowRoot);
  const content = Array.from(component.shadowRoot.querySelectorAll('span')).map(span => span.textContent).join('');
  assert.strictEqual(content, expectedContent);
}

export function querySelectorErrorOnMissing<T extends HTMLElement = HTMLElement>(
    parent: HTMLElement, selector: string): T {
  const elem = parent.querySelector<T>(selector);
  if (!elem) {
    throw new Error(`Expected element with selector ${selector} not found.`);
  }
  return elem;
}

declare global {
  interface Window {
    // Injected from karma
    assertScreenshot(elementId: string, filename: string): Promise<string|undefined>;
  }
}

const CSS_URL_REGEX = /url\(\s*(?:"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)'|([^)"'\s]+))\s*\)/gi;

function extractUrlsFromCssValue(value: string, urls: Set<string>): void {
  if (!value || value === 'none' || value === 'normal') {
    return;
  }
  CSS_URL_REGEX.lastIndex = 0;
  for (const match of value.matchAll(CSS_URL_REGEX)) {
    const rawUrl = match[1] ?? match[2] ?? match[3];
    if (!rawUrl) {
      continue;
    }
    const url = match[3] !== undefined ? rawUrl : rawUrl.replaceAll(/\\(.)/g, '$1');
    if (!url || url.startsWith('#')) {
      continue;
    }
    urls.add(url);
  }
}

function collectImageResources(root: Element): {urls: Set<string>, images: HTMLImageElement[]} {
  const urls = new Set<string>();
  const images: HTMLImageElement[] = [];

  const visit = (element: Element): void => {
    if (element instanceof HTMLImageElement) {
      images.push(element);
    }

    const style = getComputedStyle(element);
    extractUrlsFromCssValue(style.maskImage, urls);
    extractUrlsFromCssValue(style.backgroundImage, urls);

    for (const pseudo of ['::before', '::after'] as const) {
      const pseudoStyle = getComputedStyle(element, pseudo);
      if (pseudoStyle.content !== 'none' && pseudoStyle.content !== 'normal') {
        extractUrlsFromCssValue(pseudoStyle.maskImage, urls);
        extractUrlsFromCssValue(pseudoStyle.backgroundImage, urls);
        extractUrlsFromCssValue(pseudoStyle.content, urls);
      }
    }

    if (element.shadowRoot) {
      for (const child of element.shadowRoot.children) {
        visit(child);
      }
    }
    for (const child of element.children) {
      visit(child);
    }
  };

  visit(root);
  return {urls, images};
}

/**
 * Extracts all unique external/data CSS image URLs referenced by `mask-image`,
 * `background-image`, and pseudo-element `content` within `root` (including
 * open Shadow DOMs and `::before`/`::after` pseudo-elements).
 */
export function extractImageUrls(root: Element): Set<string> {
  return collectImageResources(root).urls;
}

function waitForImageElement(img: HTMLImageElement): Promise<void> {
  if (!img.currentSrc && !img.getAttribute('src') && !img.getAttribute('srcset')) {
    return Promise.resolve();
  }
  if (img.complete) {
    return img.decode().catch(() => {});
  }
  return new Promise<void>(resolve => {
    const controller = new AbortController();
    const done = (): void => {
      controller.abort();
      resolve();
    };
    const onLoad = (): void => {
      void img.decode().catch(() => {}).then(done);
    };
    img.addEventListener('load', onLoad, {once: true, signal: controller.signal});
    img.addEventListener('error', done, {once: true, signal: controller.signal});
  });
}

function preloadCssImage(url: string): Promise<void> {
  return new Promise<void>(resolve => {
    const img = new Image();
    const controller = new AbortController();
    const done = (): void => {
      controller.abort();
      resolve();
    };
    const onLoad = (): void => {
      void img.decode().catch(() => {}).then(done);
    };
    img.addEventListener('load', onLoad, {once: true, signal: controller.signal});
    img.addEventListener('error', done, {once: true, signal: controller.signal});
    img.src = url;
    if (img.complete) {
      onLoad();
    }
  });
}

/**
 * Waits for all `<img>` elements and CSS `mask-image` / `background-image` /
 * pseudo-element `content` image URLs under `root` (including open Shadow DOMs)
 * to finish loading and decoding. Broken or unreachable image URLs resolve
 * cleanly without throwing.
 */
export async function waitForImages(root: Element): Promise<void> {
  const {urls, images} = collectImageResources(root);
  if (urls.size === 0 && images.length === 0) {
    return;
  }
  await Promise.all([
    ...Array.from(urls, preloadCssImage),
    ...images.map(waitForImageElement),
  ]);
}

/**
 * Given a filename in the format "<folder>/<image.png>"
 * this function asserts that a screenshot taken from the element
 * identified by the TEST_CONTAINER_ID matches a screenshot
 * in test/interactions/goldens/linux/<folder>/<image.png>.
 *
 * Currently, it only asserts screenshots match goldens on Linux.
 * The function relies on the bindings exposed via the karma config.
 */
export async function assertScreenshot(filename: string,
                                       options: {auditA11y?: boolean|A11yAuditOptions} = {}): Promise<void> {
  // To avoid a lot of empty space in the screenshot.
  const container = document.getElementById(TEST_CONTAINER_ID)!;
  if (!container.style.width) {
    container.style.width = 'fit-content';
  }
  let frame: Window|null = window;
  while (frame) {
    frame.scrollTo(0, 0);
    frame = frame.parent !== frame ? frame.parent : null;
  }

  // For test we load the fonts though the network - front_end/testing/test_setup.ts
  // Which means we may try to take screenshot while they are loading
  await document.fonts.ready;
  await Promise.all([
    waitForImages(container),
    ...Array.from(document.body.querySelectorAll('[data-devtools-glass-pane]'), waitForImages),
  ]);
  await raf();
  // Pending activity before taking screenshots results in flakiness.
  await checkForPendingActivity();
  if (!window.assertScreenshot) {
    window.assertScreenshot = async () => {
      debugger;  // eslint-disable-line no-debugger
      return undefined;
    };
  }
  const errorMessage = await window.assertScreenshot(`#${TEST_CONTAINER_ID}`, filename);
  if (errorMessage) {
    throw new Error(errorMessage);
  }
  if (options.auditA11y) {
    await assertTestDOMIsAccessible(options.auditA11y === true ? {} : options.auditA11y);
  }
}

export function setColorScheme(scheme: 'dark'|'light'): void {
  document.documentElement.classList.toggle('theme-with-dark-background', scheme === 'dark');
}

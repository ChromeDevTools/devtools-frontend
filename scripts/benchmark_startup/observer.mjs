// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

/**
 * Injected DevTools DOM milestone observer for the startup benchmark harness.
 */

/**
 * Builds the observer snippet injected into the DevTools frontend context to
 * emit startup user timing marks using MutationObserver + a single post-mutation
 * requestAnimationFrame per mark.
 *
 * @param {number|{minElementRows?: number, panel?: string}} [options] Minimum Elements DOM tree rows or observer options.
 * @returns {string} Self-contained browser evaluation source.
 */
export function buildObserverScript(options = {}) {
  if (typeof options !== 'number' && (typeof options !== 'object' || options === null)) {
    throw new TypeError('buildObserverScript options must be a number or an object.');
  }
  const panel = typeof options === 'number' ? 'elements' : (options.panel ?? 'elements');
  if (typeof panel !== 'string' || panel.length === 0) {
    throw new RangeError('panel must be a non-empty string.');
  }
  const isElements = panel === 'elements';
  const minElementRows = typeof options === 'number' ? options : (options.minElementRows ?? 50);
  const minAllowedRows = isElements ? 1 : 0;
  if (!Number.isInteger(minElementRows) || minElementRows < minAllowedRows) {
    throw new RangeError(
        isElements ? 'minElementRows must be a positive integer in elements mode.' :
                     'minElementRows must be a non-negative integer.');
  }
  const panelJson = JSON.stringify(panel);

  return `(() => {
    if (window.__dtStartupBenchInstalled) {
      return;
    }
    window.__dtStartupBenchInstalled = true;
    const minElementRows = ${minElementRows};
    const isElements = ${isElements};
    const panelName = ${panelJson};
    const observed = new WeakSet();
    const roots = [];
    let tabsMarked = false;
    let elementsMarked = false;
    let stylesMarked = false;
    let panelMarked = false;
    let done = false;
    let elementsDisclosure = null;

    function scheduleMark(markName, label) {
      requestAnimationFrame(() => {
        performance.mark(markName);
        console.debug('__DT_BENCH_MARK__:' + label);
      });
    }

    function queryAnyRoot(selector) {
      for (let i = 0; i < roots.length; i++) {
        const root = roots[i];
        if (root !== document && !root.isConnected) {
          continue;
        }
        const match = root.querySelector(selector);
        if (match) {
          return match;
        }
      }
      return null;
    }

    function hasPanelContent(el) {
      const lightChildren = el.children;
      if (lightChildren) {
        for (let i = 0; i < lightChildren.length; i++) {
          if (lightChildren[i].tagName !== 'STYLE') {
            return true;
          }
        }
      }
      const shadow = el.shadowRoot;
      const children = shadow && shadow.children;
      if (!children) {
        return false;
      }
      for (let i = 0; i < children.length; i++) {
        const child = children[i];
        if (child.tagName === 'STYLE') {
          continue;
        }
        if (child.classList && child.classList.contains('widget')) {
          if (child.childElementCount > 0) {
            return true;
          }
        } else {
          return true;
        }
      }
      return false;
    }

    const origAttachShadow = Element.prototype.attachShadow;
    let patchedAttachShadow = null;
    let observer = null;

    function finishIfDone() {
      const allMarked = isElements ? (tabsMarked && elementsMarked && stylesMarked) : (tabsMarked && panelMarked);
      if (allMarked) {
        done = true;
        observer?.disconnect();
        roots.length = 0;
        elementsDisclosure = null;
        if (Element.prototype.attachShadow === patchedAttachShadow) {
          Element.prototype.attachShadow = origAttachShadow;
        }
      }
    }

    function check() {
      if (done) {
        return;
      }
      if (!tabsMarked && queryAnyRoot('.tabbed-pane-header-tab')) {
        tabsMarked = true;
        scheduleMark('f12-tabs-ready', 'tabs');
      }
      if (isElements) {
        if (!elementsMarked) {
          if (!elementsDisclosure || !elementsDisclosure.isConnected) {
            elementsDisclosure = null;
            for (let i = 0; i < roots.length; i++) {
              const root = roots[i];
              if (root !== document && !root.isConnected) {
                continue;
              }
              const candidates = root.querySelectorAll('.elements-disclosure');
              for (let j = 0; j < candidates.length; j++) {
                if (candidates[j].getElementsByTagName('li').length > 0) {
                  elementsDisclosure = candidates[j];
                  break;
                }
              }
              if (elementsDisclosure) {
                break;
              }
            }
          }
          if (elementsDisclosure && elementsDisclosure.getElementsByTagName('li').length >= minElementRows) {
            elementsMarked = true;
            scheduleMark('f12-elements-ready', 'elements');
          }
        }
        if (!stylesMarked && queryAnyRoot('.styles-section')) {
          stylesMarked = true;
          scheduleMark('f12-styles-ready', 'styles');
        }
      } else if (!panelMarked) {
        for (let i = 0; i < roots.length; i++) {
          const root = roots[i];
          if (root !== document && !root.isConnected) {
            continue;
          }
          const el = root.querySelector('.panel.' + CSS.escape(panelName));
          if (el && hasPanelContent(el)) {
            panelMarked = true;
            scheduleMark('f12-panel-ready', 'panel');
            break;
          }
        }
      }
      finishIfDone();
    }

    function observeRoot(root) {
      if (!root || done || observed.has(root)) {
        return;
      }
      observed.add(root);
      roots.push(root);
      observer.observe(root, {childList: true, subtree: true, attributes: true, attributeFilter: ['class']});
      const stack = [root];
      while (stack.length > 0) {
        const node = stack.pop();
        if (node.shadowRoot && !observed.has(node.shadowRoot)) {
          observeRoot(node.shadowRoot);
        }
        const children = node.children;
        if (children) {
          for (let i = 0; i < children.length; i++) {
            stack.push(children[i]);
          }
        }
      }
    }

    observer = new MutationObserver(records => {
      if (done) {
        return;
      }
      for (let i = 0; i < records.length; i++) {
        const added = records[i].addedNodes;
        for (let j = 0; j < added.length; j++) {
          const node = added[j];
          if (node.nodeType !== Node.ELEMENT_NODE) {
            continue;
          }
          const stack = [node];
          while (stack.length > 0) {
            const cur = stack.pop();
            if (cur.shadowRoot && !observed.has(cur.shadowRoot)) {
              observeRoot(cur.shadowRoot);
            }
            const children = cur.children;
            if (children) {
              for (let k = 0; k < children.length; k++) {
                stack.push(children[k]);
              }
            }
          }
        }
      }
      check();
    });

    patchedAttachShadow = function(init) {
      const shadow = origAttachShadow.call(this, init);
      if (!done) {
        observeRoot(shadow);
        check();
      }
      return shadow;
    };
    Element.prototype.attachShadow = patchedAttachShadow;

    observeRoot(document.documentElement || document);
    check();
  })();`;
}

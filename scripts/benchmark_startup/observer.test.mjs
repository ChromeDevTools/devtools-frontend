// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

// Run these tests with:
//   vpython3 third_party/node/node.py --output node_modules/mocha/bin/mocha.js scripts/benchmark_startup/observer.test.mjs

import {assert} from 'chai';
import vm from 'node:vm';

import {buildObserverScript} from './observer.mjs';

describe('benchmark_startup/observer', () => {
  function createObserverHarness() {
    const marks = [];
    const logs = [];
    const rafQueue = [];
    const observers = [];

    function matchesSelector(node, selector) {
      if (!node.classes) {
        return false;
      }
      const classParts = selector.split('.').filter(Boolean);
      return classParts.length > 0 && classParts.every(cls => node.classes.has(cls));
    }

    class FakeElement {
      nodeType = 1;
      isConnected = true;
      children = [];
      shadowRoot = null;

      constructor(tagName = 'div', classNames = []) {
        this.tagName = tagName.toUpperCase();
        this.classes = new Set(classNames);
        this.classList = {contains: cls => this.classes.has(cls)};
      }

      get childElementCount() {
        return this.children.length;
      }

      appendChild(child) {
        this.children.push(child);
        return child;
      }

      querySelector(selector) {
        return this.querySelectorAll(selector)[0] ?? null;
      }

      querySelectorAll(selector) {
        const matches = [];
        const visit = node => {
          for (const child of node.children) {
            if (matchesSelector(child, selector)) {
              matches.push(child);
            }
            visit(child);
          }
        };
        visit(this);
        return matches;
      }

      getElementsByTagName(tag) {
        const upper = tag.toUpperCase();
        const matches = [];
        const visit = node => {
          for (const child of node.children) {
            if (child.tagName === upper) {
              matches.push(child);
            }
            visit(child);
          }
        };
        visit(this);
        return matches;
      }
    }

    const originalAttachShadow = function attachShadow() {
      const shadow = new FakeElement('#shadow-root');
      this.shadowRoot = shadow;
      return shadow;
    };
    FakeElement.prototype.attachShadow = originalAttachShadow;

    class FakeMutationObserver {
      #callback;
      observedRoots = new Set();
      disconnected = false;

      constructor(callback) {
        this.#callback = callback;
        observers.push(this);
      }

      observe(root) {
        this.observedRoots.add(root);
      }

      disconnect() {
        this.disconnected = true;
        this.observedRoots.clear();
      }

      trigger(root, addedNodes = []) {
        if (!this.disconnected && this.observedRoots.has(root)) {
          this.#callback([{addedNodes}]);
        }
      }
    }

    const documentElement = new FakeElement('html');
    const sandbox = {
      window: {},
      document: {documentElement},
      Element: FakeElement,
      Node: {ELEMENT_NODE: 1},
      CSS: {escape: str => str},
      MutationObserver: FakeMutationObserver,
      requestAnimationFrame: cb => {
        rafQueue.push(cb);
        return rafQueue.length;
      },
      performance: {mark: name => marks.push(name)},
      console: {debug: msg => logs.push(msg)},
    };
    sandbox.window = sandbox;

    const flushRaf = () => {
      const pending = rafQueue.splice(0, rafQueue.length);
      for (const cb of pending) {
        cb();
      }
    };

    const notify = (root, addedNodes = []) => {
      for (const obs of observers) {
        obs.trigger(root, addedNodes);
      }
    };

    return {
      FakeElement,
      documentElement,
      sandbox,
      marks,
      logs,
      rafQueue,
      observers,
      originalAttachShadow,
      flushRaf,
      notify,
    };
  }

  it('emits tabs, elements, and styles marks via MutationObserver and dynamic shadow roots', () => {
    const h = createObserverHarness();
    vm.runInNewContext(buildObserverScript({minElementRows: 3, panel: 'elements'}), h.sandbox);

    assert.strictEqual(h.marks.length, 0);
    assert.strictEqual(h.rafQueue.length, 0);
    assert.notStrictEqual(h.FakeElement.prototype.attachShadow, h.originalAttachShadow);

    // Tabs mounted inside a dynamically attached shadow root.
    const tabsHost = new h.FakeElement('div');
    h.documentElement.appendChild(tabsHost);
    const tabsShadow = tabsHost.attachShadow({mode: 'open'});
    const tab = new h.FakeElement('div', ['tabbed-pane-header-tab']);
    tabsShadow.appendChild(tab);
    h.notify(tabsShadow, [tab]);
    assert.strictEqual(h.marks.length, 0);
    assert.strictEqual(h.rafQueue.length, 1);
    h.flushRaf();
    assert.deepStrictEqual(h.marks, ['f12-tabs-ready']);
    assert.deepStrictEqual(h.logs, ['__DT_BENCH_MARK__:tabs']);

    // Empty .elements-disclosure container must be skipped in favor of the populated tree.
    const emptyDisclosure = new h.FakeElement('div', ['elements-disclosure']);
    const treeDisclosure = new h.FakeElement('div', ['elements-disclosure']);
    treeDisclosure.appendChild(new h.FakeElement('li'));
    treeDisclosure.appendChild(new h.FakeElement('li'));
    h.documentElement.appendChild(emptyDisclosure);
    h.documentElement.appendChild(treeDisclosure);
    h.notify(h.documentElement, [emptyDisclosure, treeDisclosure]);
    h.flushRaf();
    assert.deepStrictEqual(h.marks, ['f12-tabs-ready']);

    // Reaching minElementRows emits f12-elements-ready after a single rAF.
    const thirdRow = new h.FakeElement('li');
    treeDisclosure.appendChild(thirdRow);
    h.notify(h.documentElement, [thirdRow]);
    h.flushRaf();
    assert.deepStrictEqual(h.marks, ['f12-tabs-ready', 'f12-elements-ready']);
    assert.isFalse(h.observers[0].disconnected);

    // Styles section completes elements mode, disconnects observer, and restores attachShadow.
    const stylesSection = new h.FakeElement('div', ['styles-section']);
    h.documentElement.appendChild(stylesSection);
    h.notify(h.documentElement, [stylesSection]);
    h.flushRaf();
    assert.deepStrictEqual(h.marks, ['f12-tabs-ready', 'f12-elements-ready', 'f12-styles-ready']);
    assert.deepStrictEqual(
        h.logs, ['__DT_BENCH_MARK__:tabs', '__DT_BENCH_MARK__:elements', '__DT_BENCH_MARK__:styles']);
    assert.isTrue(h.observers[0].disconnected);
    assert.strictEqual(h.FakeElement.prototype.attachShadow, h.originalAttachShadow);
  });

  it('emits tabs and panel marks for non-elements panels without firing elements marks', () => {
    const h = createObserverHarness();
    vm.runInNewContext(buildObserverScript({panel: 'console'}), h.sandbox);

    const tab = new h.FakeElement('div', ['tabbed-pane-header-tab']);
    const panelEl = new h.FakeElement('div', ['panel', 'console']);
    h.documentElement.appendChild(tab);
    h.documentElement.appendChild(panelEl);
    h.notify(h.documentElement, [tab, panelEl]);
    h.flushRaf();
    // Empty .panel.console (0 children) should not mark panel ready yet.
    assert.deepStrictEqual(h.marks, ['f12-tabs-ready']);

    // Leading <style> from registerRequiredCSS() must not mark a light-DOM panel ready.
    const styleEl = new h.FakeElement('style');
    panelEl.appendChild(styleEl);
    h.notify(h.documentElement, [styleEl]);
    h.flushRaf();
    assert.deepStrictEqual(h.marks, ['f12-tabs-ready']);

    const content = new h.FakeElement('div', ['console-view']);
    panelEl.appendChild(content);
    h.notify(h.documentElement, [content]);
    h.flushRaf();
    assert.deepStrictEqual(h.marks, ['f12-tabs-ready', 'f12-panel-ready']);
    assert.deepStrictEqual(h.logs, ['__DT_BENCH_MARK__:tabs', '__DT_BENCH_MARK__:panel']);
    assert.isTrue(h.observers[0].disconnected);
    assert.strictEqual(h.FakeElement.prototype.attachShadow, h.originalAttachShadow);
  });

  it('validates buildObserverScript options', () => {
    assert.throws(() => buildObserverScript(null), TypeError);
    assert.throws(() => buildObserverScript('invalid'), TypeError);
    assert.throws(() => buildObserverScript({minElementRows: '1; alert(1)'}), RangeError);
    assert.throws(() => buildObserverScript({minElementRows: -1}), RangeError);
    assert.throws(() => buildObserverScript({minElementRows: 1.5}), RangeError);
    assert.throws(() => buildObserverScript({minElementRows: Number.NaN}), RangeError);
    assert.throws(() => buildObserverScript(-1), RangeError);
    assert.throws(() => buildObserverScript(0), RangeError);
    assert.throws(() => buildObserverScript({minElementRows: 0}), RangeError);
    assert.throws(() => buildObserverScript({minElementRows: 0, panel: 'elements'}), RangeError);
    assert.throws(() => buildObserverScript({panel: ''}), RangeError);
    assert.throws(() => buildObserverScript({panel: 123}), RangeError);
    assert.isString(buildObserverScript(1));
    assert.isString(buildObserverScript({minElementRows: 0, panel: 'network'}));
  });

  it('emits panel mark for shadow-DOM panels with leading style elements once widget content renders', () => {
    const h = createObserverHarness();
    vm.runInNewContext(buildObserverScript({panel: 'protocol-monitor'}), h.sandbox);

    const tab = new h.FakeElement('div', ['tabbed-pane-header-tab']);
    const panelEl = new h.FakeElement('div', ['panel', 'protocol-monitor']);
    const shadow = panelEl.attachShadow({mode: 'open'});
    // createShadowRootWithCoreStyles prepends <style> tags before Widget's inner div.widget.
    const styleEl = new h.FakeElement('style');
    const widgetWrapper = new h.FakeElement('div', ['widget']);
    shadow.appendChild(styleEl);
    shadow.appendChild(widgetWrapper);
    h.documentElement.appendChild(tab);
    h.documentElement.appendChild(panelEl);
    h.notify(h.documentElement, [tab, panelEl]);
    h.flushRaf();
    // Empty div.widget inside shadowRoot must not mark panel ready yet.
    assert.deepStrictEqual(h.marks, ['f12-tabs-ready']);
    assert.isFalse(h.observers[0].disconnected);

    const view = new h.FakeElement('div', ['protocol-monitor-view']);
    widgetWrapper.appendChild(view);
    h.notify(shadow, [view]);
    h.flushRaf();
    assert.deepStrictEqual(h.marks, ['f12-tabs-ready', 'f12-panel-ready']);
    assert.deepStrictEqual(h.logs, ['__DT_BENCH_MARK__:tabs', '__DT_BENCH_MARK__:panel']);
    assert.isTrue(h.observers[0].disconnected);
    assert.strictEqual(h.FakeElement.prototype.attachShadow, h.originalAttachShadow);
  });

  it('recovers when a cached .elements-disclosure detaches and a replacement mounts in another shadow root', () => {
    const h = createObserverHarness();
    vm.runInNewContext(buildObserverScript({minElementRows: 3, panel: 'elements'}), h.sandbox);

    const initialDisclosure = new h.FakeElement('div', ['elements-disclosure']);
    initialDisclosure.appendChild(new h.FakeElement('li'));
    initialDisclosure.appendChild(new h.FakeElement('li'));
    h.documentElement.appendChild(initialDisclosure);
    h.notify(h.documentElement, [initialDisclosure]);
    h.flushRaf();
    assert.deepStrictEqual(h.marks, []);

    // Detaching the cached disclosure must clear it so further mutations on it do not trigger a mark.
    initialDisclosure.isConnected = false;
    h.documentElement.children = h.documentElement.children.filter(child => child !== initialDisclosure);
    initialDisclosure.appendChild(new h.FakeElement('li'));
    h.notify(h.documentElement, []);
    h.flushRaf();
    assert.deepStrictEqual(h.marks, []);

    // Mounting a replacement disclosure inside a later shadow root must be discovered and marked.
    const host = new h.FakeElement('div');
    h.documentElement.appendChild(host);
    const shadow = host.attachShadow({mode: 'open'});
    const replacement = new h.FakeElement('div', ['elements-disclosure']);
    replacement.appendChild(new h.FakeElement('li'));
    replacement.appendChild(new h.FakeElement('li'));
    replacement.appendChild(new h.FakeElement('li'));
    shadow.appendChild(replacement);
    h.notify(shadow, [replacement]);
    h.flushRaf();
    assert.deepStrictEqual(h.marks, ['f12-elements-ready']);
  });

  it('skips duplicate installation, discovers pre-attached shadow roots in addedNodes, and ignores disconnected roots',
     () => {
       const h = createObserverHarness();
       const script = buildObserverScript({minElementRows: 1, panel: 'elements'});
       vm.runInNewContext(script, h.sandbox);
       const firstPatched = h.FakeElement.prototype.attachShadow;
       assert.lengthOf(h.observers, 1);

       // Re-injecting into the same window must be a no-op.
       vm.runInNewContext(script, h.sandbox);
       assert.lengthOf(h.observers, 1);
       assert.strictEqual(h.FakeElement.prototype.attachShadow, firstPatched);

       // Disconnected shadow roots must not satisfy milestone queries.
       const detachedHost = new h.FakeElement('div');
       const detachedShadow = detachedHost.attachShadow({mode: 'open'});
       detachedShadow.isConnected = false;
       detachedShadow.appendChild(new h.FakeElement('div', ['tabbed-pane-header-tab']));
       h.notify(detachedShadow, []);
       h.flushRaf();
       assert.deepStrictEqual(h.marks, []);

       // Pre-attached shadow root inside a newly added subtree (alongside a non-element node).
       const wrapper = new h.FakeElement('div');
       const nestedHost = new h.FakeElement('div');
       const preAttachedShadow = h.originalAttachShadow.call(nestedHost, {mode: 'open'});
       preAttachedShadow.appendChild(new h.FakeElement('div', ['tabbed-pane-header-tab']));
       const disclosure = new h.FakeElement('div', ['elements-disclosure']);
       disclosure.appendChild(new h.FakeElement('li'));
       preAttachedShadow.appendChild(disclosure);
       preAttachedShadow.appendChild(new h.FakeElement('div', ['styles-section']));
       wrapper.appendChild(nestedHost);
       h.documentElement.appendChild(wrapper);

       const textNode = {nodeType: 3};
       h.notify(h.documentElement, [textNode, wrapper]);
       h.flushRaf();
       assert.deepStrictEqual(h.marks, ['f12-tabs-ready', 'f12-elements-ready', 'f12-styles-ready']);
       assert.isTrue(h.observers[0].disconnected);
     });

  it('does not clobber an attachShadow wrapper installed after the observer', () => {
    const h = createObserverHarness();
    vm.runInNewContext(buildObserverScript({panel: 'console'}), h.sandbox);

    const observerAttachShadow = h.FakeElement.prototype.attachShadow;
    let outerCalls = 0;
    const outerWrapper = function(init) {
      outerCalls++;
      return observerAttachShadow.call(this, init);
    };
    h.FakeElement.prototype.attachShadow = outerWrapper;

    const tab = new h.FakeElement('div', ['tabbed-pane-header-tab']);
    const panelEl = new h.FakeElement('div', ['panel', 'console']);
    panelEl.appendChild(new h.FakeElement('div', ['console-view']));
    h.documentElement.appendChild(tab);
    h.documentElement.appendChild(panelEl);
    h.notify(h.documentElement, [tab, panelEl]);
    h.flushRaf();

    assert.isTrue(h.observers[0].disconnected);
    assert.strictEqual(h.FakeElement.prototype.attachShadow, outerWrapper);
    const afterHost = new h.FakeElement('div');
    const afterShadow = afterHost.attachShadow({mode: 'open'});
    assert.strictEqual(outerCalls, 1);
    assert.strictEqual(afterHost.shadowRoot, afterShadow);
  });
});

// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import './extensions.js';

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import {renderElementIntoDOM} from '../../testing/DOMHelpers.js';

import type * as Extensions from './extensions.js';

function extractPublicShape(value: unknown): unknown {
  if (typeof value === 'function') {
    return '<function>';
  }
  if (typeof value !== 'object' || value === null) {
    return value;
  }
  const propertyNames: string[] = [];
  for (const property in value) {
    propertyNames.push(property);
  }
  propertyNames.sort();

  const shape: Record<string, unknown> = {};
  for (const prop of propertyNames) {
    shape[prop] = extractPublicShape(Reflect.get(value, prop));
  }
  return shape;
}

describe('ExtensionAPI', () => {
  it('exposes the expected public interface on webInspector', async () => {
    const extensionInfo: Extensions.ExtensionAPI.ExtensionDescriptor = {
      startPage: 'http://devtools-extensions.oopif.test:8000/devtools/resources/extension-main.html',
      name: 'test extension',
      exposeExperimentalAPIs: true,
      exposeWebInspectorNamespace: true,
    };

    const originalChromeDescriptor = Object.getOwnPropertyDescriptor(window, 'chrome');
    const warnStub = sinon.stub(console, 'warn');
    const iframe = document.createElement('iframe');
    renderElementIntoDOM(iframe);
    const targetWindow = iframe.contentWindow;
    assert.isNotNull(targetWindow);

    let clientPort: MessagePort|undefined;
    let serverPort: MessagePort|undefined;

    try {
      const testHook = (extensionServerClient: unknown, coreAPI: unknown): void => {
        if (typeof extensionServerClient === 'object' && extensionServerClient !== null) {
          const port = Reflect.get(extensionServerClient, '_port');
          if (port instanceof MessagePort) {
            clientPort = port;
          }
        }
        if (typeof coreAPI === 'object' && coreAPI !== null) {
          const panels = Reflect.get(coreAPI, 'panels');
          if (typeof panels === 'object' && panels !== null) {
            Reflect.set(panels, 'themeName', 'themeNameForTest');
          }
        }
      };

      const injectedScript = self.buildExtensionAPIInjectedScript(extensionInfo, '', 'default', [], testHook);
      assert.include(injectedScript, '(function(injectedScriptId){ (');
      assert.include(injectedScript, '"exposeWebInspectorNamespace":true');
      assert.include(injectedScript, ',null,"default",[],');
      assert.include(injectedScript, 'themeNameForTest');

      Reflect.set(window, 'chrome', {});
      const registerMessagePromise =
          new Promise<MessageEvent>(resolve => targetWindow.addEventListener('message', resolve, {once: true}));

      self.injectedExtensionAPI(extensionInfo, '', 'default', [], testHook, 1, targetWindow);

      const registerMessage = await registerMessagePromise;
      assert.strictEqual(registerMessage.data, 'registerExtension');
      assert.lengthOf(registerMessage.ports, 1);
      serverPort = registerMessage.ports[0];

      assert.exists(window.webInspector);
      assert.deepEqual(extractPublicShape(window.webInspector), {
        inspectedWindow: {
          eval: '<function>',
          getResources: '<function>',
          onResourceAdded: {
            addListener: '<function>',
            removeListener: '<function>',
          },
          onResourceContentCommitted: {
            addListener: '<function>',
            removeListener: '<function>',
          },
          reload: '<function>',
        },
        languageServices: {
          getWasmGlobal: '<function>',
          getWasmLinearMemory: '<function>',
          getWasmLocal: '<function>',
          getWasmOp: '<function>',
          registerLanguageExtensionPlugin: '<function>',
          reportResourceLoad: '<function>',
          unregisterLanguageExtensionPlugin: '<function>',
        },
        network: {
          addRequestHeaders: '<function>',
          getHAR: '<function>',
          onFinished: {
            addListener: '<function>',
            removeListener: '<function>',
          },
          onNavigated: {
            addListener: '<function>',
            removeListener: '<function>',
          },
          onRequestFinished: {
            addListener: '<function>',
            removeListener: '<function>',
          },
        },
        panels: {
          SearchAction: {
            CancelSearch: 'cancelSearch',
            NextSearchResult: 'nextSearchResult',
            PerformSearch: 'performSearch',
            PreviousSearchResult: 'previousSearchResult',
          },
          create: '<function>',
          elements: {
            createSidebarPane: '<function>',
            onSelectionChanged: {
              addListener: '<function>',
              removeListener: '<function>',
            },
          },
          network: {
            show: '<function>',
          },
          openResource: '<function>',
          setOpenResourceHandler: '<function>',
          setThemeChangeHandler: '<function>',
          sources: {
            createSidebarPane: '<function>',
            onSelectionChanged: {
              addListener: '<function>',
              removeListener: '<function>',
            },
          },
          themeName: 'themeNameForTest',
        },
        performance: {
          onProfilingStarted: {
            addListener: '<function>',
            removeListener: '<function>',
          },
          onProfilingStopped: {
            addListener: '<function>',
            removeListener: '<function>',
          },
        },
        recorder: {
          createView: '<function>',
          registerRecorderExtensionPlugin: '<function>',
          unregisterRecorderExtensionPlugin: '<function>',
        },
        resources: {
          addRequestHeaders: '<function>',
          getHAR: '<function>',
          onFinished: {
            addListener: '<function>',
            removeListener: '<function>',
          },
          onNavigated: {
            addListener: '<function>',
            removeListener: '<function>',
          },
          onRequestFinished: {
            addListener: '<function>',
            removeListener: '<function>',
          },
        },
      });

      assert.strictEqual(Reflect.get(window.webInspector, 'resources'), window.webInspector.network);
      assert.strictEqual(Reflect.get(window.webInspector.network, 'onFinished'),
                         window.webInspector.network.onRequestFinished);
      assert.deepEqual(warnStub.args, [
        ['network.onFinished is deprecated. Use network.onRequestFinished instead'],
        ['webInspector.resources is deprecated. Use webInspector.network instead'],
      ]);
    } finally {
      warnStub.restore();
      clientPort?.close();
      serverPort?.close();
      iframe.remove();
      delete window.webInspector;
      if (originalChromeDescriptor) {
        Object.defineProperty(window, 'chrome', originalChromeDescriptor);
      } else {
        Reflect.deleteProperty(window, 'chrome');
      }
    }
  });

  // Extension panels forward DevTools keyboard shortcuts back to the host,
  // unless an editable element has focus. Because document.activeElement stops
  // at the shadow host, these tests verify that forwardKeyboardEvent traverses
  // nested shadow roots so typing in shadow DOM inputs is not intercepted while
  // non-editable shadow elements and modifier shortcuts are still forwarded.
  describe('forwardKeyboardEvent', () => {
    const KEY_A = 65;
    const CTRL_KEY_A = KEY_A | (2 << 8);

    async function setupExtensionWithShortcuts(keysToForward: number[]): Promise<{
      targetDocument: Document,
      cleanup: () => void,
    }> {
      const extensionInfo: Extensions.ExtensionAPI.ExtensionDescriptor = {
        startPage: 'http://devtools-extensions.oopif.test:8000/devtools/resources/extension-main.html',
        name: 'test extension',
        exposeExperimentalAPIs: false,
        exposeWebInspectorNamespace: false,
      };
      const originalChromeDescriptor = Object.getOwnPropertyDescriptor(window, 'chrome');
      const iframe = document.createElement('iframe');
      renderElementIntoDOM(iframe);
      const targetWindow = iframe.contentWindow;
      assert.isNotNull(targetWindow);

      let clientPort: MessagePort|undefined;
      const testHook = (extensionServerClient: unknown): void => {
        if (typeof extensionServerClient === 'object' && extensionServerClient !== null) {
          const port = Reflect.get(extensionServerClient, '_port');
          if (port instanceof MessagePort) {
            clientPort = port;
          }
        }
      };

      Reflect.set(window, 'chrome', {});
      const registerMessagePromise =
          new Promise<MessageEvent>(resolve => targetWindow.addEventListener('message', resolve, {once: true}));
      self.injectedExtensionAPI(extensionInfo, '', 'default', keysToForward, testHook, 1, targetWindow);
      const registerMessage = await registerMessagePromise;
      const serverPort = registerMessage.ports[0];

      return {
        targetDocument: targetWindow.document,
        cleanup: () => {
          clientPort?.close();
          serverPort?.close();
          iframe.remove();
          if (originalChromeDescriptor) {
            Object.defineProperty(window, 'chrome', originalChromeDescriptor);
          } else {
            Reflect.deleteProperty(window, 'chrome');
          }
        },
      };
    }

    function dispatchKeyDown(target: EventTarget, init: KeyboardEventInit = {}): KeyboardEvent {
      const event = new KeyboardEvent('keydown', {
        key: 'a',
        code: 'KeyA',
        keyCode: KEY_A,
        bubbles: true,
        cancelable: true,
        composed: true,
        ...init,
      });
      target.dispatchEvent(event);
      return event;
    }

    it('does not intercept typing in editable elements inside nested shadow roots', async () => {
      const {targetDocument, cleanup} = await setupExtensionWithShortcuts([KEY_A]);
      try {
        const outerHost = targetDocument.createElement('div');
        const outerShadow = outerHost.attachShadow({mode: 'open'});
        const input = targetDocument.createElement('input');
        const innerHost = targetDocument.createElement('div');
        const innerShadow = innerHost.attachShadow({mode: 'open'});
        const textarea = targetDocument.createElement('textarea');
        const editable = targetDocument.createElement('div');
        editable.contentEditable = 'true';
        innerShadow.append(textarea, editable);
        outerShadow.append(input, innerHost);
        targetDocument.body.appendChild(outerHost);

        input.focus();
        assert.isFalse(dispatchKeyDown(input).defaultPrevented);

        textarea.focus();
        assert.isFalse(dispatchKeyDown(textarea).defaultPrevented);

        editable.focus();
        assert.isFalse(dispatchKeyDown(editable).defaultPrevented);
      } finally {
        cleanup();
      }
    });

    it('still forwards shortcut keys for non-editable shadow elements and modifier shortcuts in shadow inputs',
       async () => {
         const {targetDocument, cleanup} = await setupExtensionWithShortcuts([KEY_A, CTRL_KEY_A]);
         try {
           const host = targetDocument.createElement('div');
           const shadowRoot = host.attachShadow({mode: 'open'});
           const button = targetDocument.createElement('button');
           const input = targetDocument.createElement('input');
           shadowRoot.append(button, input);
           targetDocument.body.appendChild(host);

           button.focus();
           assert.isTrue(dispatchKeyDown(button).defaultPrevented);

           input.focus();
           assert.isTrue(dispatchKeyDown(input, {ctrlKey: true}).defaultPrevented);
         } finally {
           cleanup();
         }
       });
  });
});

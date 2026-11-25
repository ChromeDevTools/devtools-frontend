// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Root from '../../../core/root/root.js';
import * as SDK from '../../../core/sdk/sdk.js';
import {
  assertIsError,
  assertIsResult,
  assertRequiresApproval,
} from '../../../testing/AiAssistanceHelpers.js';
import {updateHostConfig} from '../../../testing/EnvironmentHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {setupRuntimeHooks} from '../../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../../testing/SettingsHelpers.js';
import * as AiAssistance from '../ai_assistance.js';

describe('ExecuteJavaScriptTool', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();
  let element: sinon.SinonStubbedInstance<SDK.DOMModel.DOMNode>;
  let target: sinon.SinonStubbedInstance<SDK.Target.Target>;
  let domModel: sinon.SinonStubbedInstance<SDK.DOMModel.DOMModel>;

  beforeEach(() => {
    target = sinon.createStubInstance(SDK.Target.Target);
    target.model.returns(null);

    domModel = sinon.createStubInstance(SDK.DOMModel.DOMModel);
    domModel.target.returns(target);

    element = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    element.domModel.returns(domModel);
    element.backendNodeId.returns(99 as unknown as ReturnType<SDK.DOMModel.DOMNode['backendNodeId']>);
    element.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'));
  });

  function createContext(observation: string) {
    return {
      getExecutionContextNode: () => element,
      execJs: sinon.stub().resolves(observation),
      changeManager:
          new AiAssistance.ChangeManager.ChangeManager(sinon.createStubInstance(SDK.TargetManager.TargetManager)),
      createExtensionScope: sinon.stub().returns({
        install: sinon.stub().resolves(),
        uninstall: sinon.stub().resolves(),
      }),
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };
  }

  it('successfully executes JS code', async () => {
    const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
    const mockExecJs = sinon.stub().resolves('{"success": true}');
    const mockScope = {
      install: sinon.stub().resolves(),
      uninstall: sinon.stub().resolves(),
    };

    const context = {
      getExecutionContextNode: () => element,
      execJs: mockExecJs,
      changeManager:
          new AiAssistance.ChangeManager.ChangeManager(sinon.createStubInstance(SDK.TargetManager.TargetManager)),
      createExtensionScope: sinon.stub().returns(mockScope),
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler({
      explanation: 'Check element',
      title: 'Title',
      code: 'console.log("hello")',
    },
                                        context);

    assertIsResult(response);
    assert.strictEqual(response.result, '{"success": true}');
    sinon.assert.calledOnce(mockExecJs);
    assert.strictEqual(mockExecJs.firstCall.args[0], `async function ($0, data) {
  try {
    console.log("hello")
    ;
    return data;
  } catch (error) {
    return error;
  }
}`);
  });

  describe('observation byte length limit', () => {
    const defaultArgs = {
      explanation: 'Test output size limits',
      title: 'Title',
      code: 'console.log("test")',
    };

    it('returns successful result when output is exactly 8000 bytes', async () => {
      const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
      const context = createContext('a'.repeat(8_000));

      const response = await tool.handler(defaultArgs, context);

      assertIsResult(response);
      assert.strictEqual(response.result, 'a'.repeat(8_000));
    });

    it('returns error when output exceeds 8000 WTF-8 bytes', async () => {
      const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
      const context = createContext('é'.repeat(4_001));

      const response = await tool.handler(defaultArgs, context);

      assertIsResult(response);
      assert.strictEqual(response.result, 'Error: Output of 8002 bytes exceeded the maximum allowed (8000 bytes).');
    });
  });

  it('returns error when execution context node is missing', async () => {
    const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
    const mockExecJs = sinon.stub();
    const context = {
      getExecutionContextNode: () => null,
      execJs: mockExecJs,
      changeManager:
          new AiAssistance.ChangeManager.ChangeManager(sinon.createStubInstance(SDK.TargetManager.TargetManager)),
      createExtensionScope: sinon.stub(),
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://cdn.example.net'),
      }),
    };

    const response = await tool.handler({
      explanation: 'Check element',
      title: 'Title',
      code: 'console.log("hello")',
    },
                                        context);

    assertIsError(response);
    assert.match(response.error, /^Error: Could not find the context node for execution\./);
    assert.include(response.error, 'https://cdn.example.net');
    assert.include(response.error, 'do not retry executeJavaScript');
    sinon.assert.notCalled(mockExecJs);
  });

  it('returns error when user denies execution', async () => {
    const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
    const context = {
      getExecutionContextNode: () => element,
      execJs: sinon.stub(),
      changeManager:
          new AiAssistance.ChangeManager.ChangeManager(sinon.createStubInstance(SDK.TargetManager.TargetManager)),
      createExtensionScope: sinon.stub().returns({
        install: sinon.stub().resolves(),
        uninstall: sinon.stub().resolves(),
      }),
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler({
      explanation: 'Check element',
      title: 'Title',
      code: 'console.log("hello")',
    },
                                        context, {approved: false});

    assertIsError(response);
    assert.strictEqual(response.error, 'Error: User denied code execution with side effects.');
  });

  it('returns error when JS execution is disabled by Host Config (NO_SCRIPTS)', async () => {
    updateHostConfig({
      devToolsFreestyler: {
        executionMode: Root.Runtime.HostConfigFreestylerExecutionMode.NO_SCRIPTS,
      },
    });

    const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
    const context = {
      getExecutionContextNode: () => element,
      execJs: sinon.stub(),
      changeManager:
          new AiAssistance.ChangeManager.ChangeManager(sinon.createStubInstance(SDK.TargetManager.TargetManager)),
      createExtensionScope: sinon.stub().returns({
        install: sinon.stub().resolves(),
        uninstall: sinon.stub().resolves(),
      }),
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler({
      explanation: 'Check element',
      title: 'Title',
      code: 'console.log("hello")',
    },
                                        context);

    assertIsError(response);
    assert.strictEqual(response.error, 'Error: JavaScript execution is currently disabled.');
  });

  it('returns error when JS execution modifying page is disabled by Host Config (SIDE_EFFECT_FREE_SCRIPTS_ONLY)',
     async () => {
       updateHostConfig({
         devToolsFreestyler: {
           executionMode: Root.Runtime.HostConfigFreestylerExecutionMode.SIDE_EFFECT_FREE_SCRIPTS_ONLY,
         },
       });

       const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
       const mockExecJs = sinon.stub().rejects(new AiAssistance.EvaluateAction.SideEffectError('side effect error'));
       const mockScope = {
         install: sinon.stub().resolves(),
         uninstall: sinon.stub().resolves(),
       };
       const context = {
         getExecutionContextNode: () => element,
         execJs: mockExecJs,
         changeManager:
             new AiAssistance.ChangeManager.ChangeManager(sinon.createStubInstance(SDK.TargetManager.TargetManager)),
         createExtensionScope: sinon.stub().returns(mockScope),
         getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
           status: 'ESTABLISHED_ORIGIN',
           origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
         }),
       };

       const response = await tool.handler({
         explanation: 'Check element',
         title: 'Title',
         code: 'console.log("hello")',
       },
                                           context);

       assertIsError(response);
       assert.strictEqual(response.error, 'Error: JavaScript execution that modifies the page is currently disabled.');
     });

  it('requires approval when side effect is detected', async () => {
    const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
    const mockExecJs = sinon.stub().rejects(new AiAssistance.EvaluateAction.SideEffectError('side effect error'));
    const mockScope = {
      install: sinon.stub().resolves(),
      uninstall: sinon.stub().resolves(),
    };
    const context = {
      getExecutionContextNode: () => element,
      execJs: mockExecJs,
      changeManager:
          new AiAssistance.ChangeManager.ChangeManager(sinon.createStubInstance(SDK.TargetManager.TargetManager)),
      createExtensionScope: sinon.stub().returns(mockScope),
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler({
      explanation: 'Check element',
      title: 'Title',
      code: 'console.log("hello")',
    },
                                        context);

    assertRequiresApproval(response);
    assert.exists(response.description);
  });

  describe('timer cleanup', () => {
    let clock: sinon.SinonFakeTimers;
    beforeEach(() => {
      clock = sinon.useFakeTimers({toFake: ['setTimeout', 'clearTimeout']});
    });

    it('clears the timeout after execution completes', async () => {
      const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
      const mockExecJs = sinon.stub().resolves('{"success": true}');
      const mockScope = {
        install: sinon.stub().resolves(),
        uninstall: sinon.stub().resolves(),
      };

      const context = {
        getExecutionContextNode: () => element,
        execJs: mockExecJs,
        changeManager:
            new AiAssistance.ChangeManager.ChangeManager(sinon.createStubInstance(SDK.TargetManager.TargetManager)),
        createExtensionScope: sinon.stub().returns(mockScope),
        getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
          status: 'ESTABLISHED_ORIGIN',
          origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
        }),
      };

      const response = await tool.handler({
        explanation: 'Check element',
        title: 'Title',
        code: 'console.log("hello")',
      },
                                          context);

      assertIsResult(response);
      assert.strictEqual(clock.countTimers(), 0);
    });

    it('clears the timeout after execution throws an error', async () => {
      const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
      const mockExecJs = sinon.stub().rejects(new Error('some execution error'));
      const mockScope = {
        install: sinon.stub().resolves(),
        uninstall: sinon.stub().resolves(),
      };

      const context = {
        getExecutionContextNode: () => element,
        execJs: mockExecJs,
        changeManager:
            new AiAssistance.ChangeManager.ChangeManager(sinon.createStubInstance(SDK.TargetManager.TargetManager)),
        createExtensionScope: sinon.stub().returns(mockScope),
        getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
          status: 'ESTABLISHED_ORIGIN',
          origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
        }),
      };

      const response = await tool.handler({
        explanation: 'Check element',
        title: 'Title',
        code: 'console.log("hello")',
      },
                                          context);

      assertIsResult(response);
      assert.strictEqual(clock.countTimers(), 0);
    });

    it('handles script timeout and returns error', async () => {
      const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
      let resolveMockPromise: (value: string) => void = () => {};
      const mockPromise = new Promise<string>(resolve => {
        resolveMockPromise = resolve;
      });
      const mockExecJs = sinon.stub().returns(mockPromise);
      const mockScope = {
        install: sinon.stub().resolves(),
        uninstall: sinon.stub().resolves(),
      };

      const context = {
        getExecutionContextNode: () => element,
        execJs: mockExecJs,
        changeManager:
            new AiAssistance.ChangeManager.ChangeManager(sinon.createStubInstance(SDK.TargetManager.TargetManager)),
        createExtensionScope: sinon.stub().returns(mockScope),
        getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
          status: 'ESTABLISHED_ORIGIN',
          origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
        }),
      };

      const responsePromise = tool.handler({
        explanation: 'Check element',
        title: 'Title',
        code: 'console.log("hello")',
      },
                                           context);

      // Fast-forward time to trigger the timeout
      await clock.tickAsync(5000);

      const response = await responsePromise;
      assertIsResult(response);
      assert.strictEqual(response.result, 'Error: Script execution exceeded the maximum allowed time.');
      assert.strictEqual(clock.countTimers(), 0);
      resolveMockPromise('done');
    });
  });

  describe('validateCode', () => {
    const {validateCode} = AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool;

    const SIZE_ERROR_HEADER = 'Error: The code was not run because it exceeds size limits:';
    const LONG_LINES_ADVICE = '- Lines longer than 160 characters. Break them into shorter lines, ' +
        'for example by splitting long strings or selectors with concatenation, ' +
        'or by putting arguments on separate lines:';

    it('accepts multi-line arrow function expressions and computed style queries', () => {
      const code = `const banner = Array.from(document.querySelectorAll('*')).find(el =>
  el.id?.toLowerCase().includes('banner') ||
  el.className?.toLowerCase().includes('banner') ||
  el.getAttribute('role') === 'banner'
);

const data = {
  bannerFound: !!banner,
  tagName: banner?.tagName,
  id: banner?.id,
  className: banner?.className,
  innerHTML: banner?.innerHTML,
  rect: banner?.getBoundingClientRect(),
  computedStyle: banner ? {
    display: window.getComputedStyle(banner).display,
    visibility: window.getComputedStyle(banner).visibility,
    opacity: window.getComputedStyle(banner).opacity,
    width: window.getComputedStyle(banner).width,
    height: window.getComputedStyle(banner).height
  } : null
};`;
      assert.isUndefined(validateCode(code));
    });

    it('accepts multi-line filter predicates with logical operators', () => {
      const codeWithDetailedMap = `const ads = Array.from(document.querySelectorAll('*')).filter(el =>
  /ad|banner|promo|camp/i.test(el.id + el.className) &&
  !el.classList.contains('site-header')
);

const data = ads.map(el => ({
  tag: el.tagName,
  id: el.id,
  class: el.className,
  visible: el.offsetWidth > 0,
  text: el.innerText.substring(0, 50)
}));`;
      assert.isUndefined(validateCode(codeWithDetailedMap));

      const codeWithCompactMap = `const ads = Array.from(document.querySelectorAll('*')).filter(el =>
  /ad|banner|promo|camp/i.test(el.id + el.className) &&
  !el.classList.contains('site-header')
);
const data = ads.map(el => ({tag: el.tagName, id: el.id, class: el.className}));`;
      assert.isUndefined(validateCode(codeWithCompactMap));
    });

    it('accepts multi-line chained array methods and attribute selectors', () => {
      const code =
          `const data = Array.from(document.querySelectorAll('[class*="banner"], [id*="banner"], [class*="ad"], [id*="ad"]'))
  .filter(el => !el.classList.contains('site-header'))
  .map(el => ({
    tag: el.tagName,
    id: el.id,
    class: el.className,
    visible: el.offsetParent !== null
  }));`;
      assert.isUndefined(validateCode(code));
    });

    it('returns an error with the line count when code exceeds 50 lines', () => {
      const longCode = Array.from({length: 55}, (_, i) => `const var${i} = ${i};`).join('\n');
      assert.strictEqual(
          validateCode(longCode),
          `${SIZE_ERROR_HEADER}\n` +
              '- The code is 55 lines (max 50). Split the logic into smaller calls and return intermediate results in `data`.',
      );
    });

    it('returns an error when multiple statements or conditions are crammed onto a single line over 160 characters', () => {
      const crammedOneLiner =
          'const banner = Array.from(document.querySelectorAll(\'*\')).find(el => el.id?.toLowerCase().includes(\'banner\') || el.className?.toLowerCase().includes(\'banner\') || el.getAttribute(\'role\') === \'banner\');';
      assert.strictEqual(
          validateCode(crammedOneLiner),
          `${SIZE_ERROR_HEADER}\n${LONG_LINES_ADVICE}\n` +
              '  - Line 1 is 200 characters: `const banner = Array.from(document.querySelectorAll(\'*\')).f…`',
      );
    });

    it('returns an error with the line number, length, and preview when a line exceeds 160 characters', () => {
      const longLineCode = `if (true) {\n  const longVar = "${'a'.repeat(140)}";\n}`;
      assert.strictEqual(
          validateCode(longLineCode),
          `${SIZE_ERROR_HEADER}\n${LONG_LINES_ADVICE}\n` +
              `  - Line 2 is 161 characters: \`const longVar = "${'a'.repeat(42)}…\``,
      );
    });

    it('reports at most 3 long lines and counts the rest', () => {
      const longLinesCode = Array.from({length: 5}, (_, i) => `const v${i} = "${'b'.repeat(160)}";`).join('\n');
      assert.strictEqual(
          validateCode(longLinesCode),
          `${SIZE_ERROR_HEADER}\n${LONG_LINES_ADVICE}\n` +
              `  - Line 1 is 174 characters: \`const v0 = "${'b'.repeat(47)}…\`\n` +
              `  - Line 2 is 174 characters: \`const v1 = "${'b'.repeat(47)}…\`\n` +
              `  - Line 3 is 174 characters: \`const v2 = "${'b'.repeat(47)}…\`\n` +
              '  - 2 more lines not shown.',
      );
    });

    it('returns an error with the character count when total character count exceeds 2500', () => {
      const bulkCode = Array.from({length: 30}, (_, i) => `const var${i} = "${'x'.repeat(75)}";`).join('\n');
      assert.strictEqual(
          validateCode(bulkCode),
          `${SIZE_ERROR_HEADER}\n` +
              '- The code is 2779 characters (max 2500). Remove unneeded code or split the logic into smaller calls.',
      );
    });

    it('reports every exceeded limit in one error', () => {
      const code = [
        `const longVar = "${'a'.repeat(160)}";`,
        ...Array.from({length: 50}, (_, i) => `const var${i} = "${'x'.repeat(50)}";`),
      ].join('\n');
      assert.strictEqual(
          validateCode(code),
          `${SIZE_ERROR_HEADER}\n` +
              '- The code is 51 lines (max 50). Split the logic into smaller calls and return intermediate results in `data`.\n' +
              `${LONG_LINES_ADVICE}\n` +
              `  - Line 1 is 179 characters: \`const longVar = "${'a'.repeat(42)}…\`\n` +
              '- The code is 3569 characters (max 2500). Remove unneeded code or split the logic into smaller calls.',
      );
    });

    it('accepts code that is exactly 50 lines', () => {
      const code = Array.from({length: 50}, (_, i) => `const var${i} = ${i};`).join('\n');
      assert.isUndefined(validateCode(code));
    });

    it('accepts lines of exactly 160 characters and exactly 2500 characters in total', () => {
      const code = [
        ...Array.from({length: 15}, () => `// ${'x'.repeat(157)}`),
        `// ${'x'.repeat(82)}`,
      ].join('\n');
      assert.isUndefined(validateCode(code));
    });

    it('keeps the 40-line and 120-character soft targets in the prompt description to encourage readability', () => {
      const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
      assert.include(tool.parameters.properties.code.description, 'max 40 lines');
      assert.include(tool.parameters.properties.code.description, 'max 120 characters per line');
    });
  });

  it('advertises DOM Element uid serialization for numeric uid tools without naming setElementStyles', () => {
    const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
    const {description} = tool.parameters.properties.code;
    assert.include(description, 'DOM `Element`');
    assert.include(description, '(uid=<backendNodeId>)');
    assert.include(description, '(uid=15) <div id="card">...</div>');
    assert.include(description, `up to ${AiAssistance.EvaluateAction.MAX_SERIALIZED_ELEMENT_UIDS} elements per call`);
    assert.include(description, 'numeric element `uid`s');
    assert.notInclude(description, 'setElementStyles');
  });

  it('validates code and executes successfully when V2 architecture is enabled', async () => {
    updateHostConfig({devToolsAiV2Architecture: {enabled: true}});
    const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
    const mockScope = {
      install: sinon.stub().resolves(),
      uninstall: sinon.stub().resolves(),
    };
    const context = {
      getExecutionContextNode: () => element,
      execJs: sinon.stub().resolves('undefined'),
      changeManager:
          new AiAssistance.ChangeManager.ChangeManager(sinon.createStubInstance(SDK.TargetManager.TargetManager)),
      createExtensionScope: sinon.stub().returns(mockScope),
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler(
        {
          explanation: 'Check element',
          title: 'Title',
          code: 'const a = 1;\nconst b = 2;',
        },
        context,
    );

    assertIsResult(response);
  });

  it('returns error result when V2 architecture is enabled and code violates limits', async () => {
    updateHostConfig({devToolsAiV2Architecture: {enabled: true}});
    const longCode = Array.from({length: 55}, (_, i) => `const var${i} = ${i};`).join('\n');
    const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
    const mockScope = {
      install: sinon.stub().resolves(),
      uninstall: sinon.stub().resolves(),
    };
    const context = {
      getExecutionContextNode: () => element,
      execJs: sinon.stub().resolves('undefined'),
      changeManager:
          new AiAssistance.ChangeManager.ChangeManager(sinon.createStubInstance(SDK.TargetManager.TargetManager)),
      createExtensionScope: sinon.stub().returns(mockScope),
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler(
        {
          explanation: 'Check element',
          title: 'Title',
          code: longCode,
        },
        context,
    );

    assertIsError(response);
    assert.match(response.error, /The code is 55 lines \(max 50\)/);
  });

  describe('blocked network requests', () => {
    const HINT_PHRASE = 'Network access (e.g., fetch, XMLHttpRequest) is blocked for JavaScript run by this tool';
    const SKILL_PHRASE = 'load the `network` skill with `learnSkills`';

    const defaultArgs = {
      explanation: 'Fetch reviews',
      title: 'Fetching reviews',
      code: 'const data = await fetch("/api/reviews");',
    };

    describe('with the V2 architecture', () => {
      beforeEach(() => {
        updateHostConfig({devToolsAiV2Architecture: {enabled: true}});
      });

      it('explains that network access is blocked and points to the network tools when fetch fails', async () => {
        const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
        const response = await tool.handler(defaultArgs, createContext('Error: Failed to fetch'));

        assertIsResult(response);
        assert.include(response.result, 'Error: Failed to fetch\n');
        assert.include(response.result, HINT_PHRASE);
        assert.include(response.result, SKILL_PHRASE);
        assert.include(response.result, 'listNetworkRequests');
      });

      it('explains that network access is blocked when a synchronous XMLHttpRequest fails', async () => {
        const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
        const xhrError =
            'Error: Failed to execute \'send\' on \'XMLHttpRequest\': Failed to load \'https://example.com/api/reviews\'.';
        const response = await tool.handler(defaultArgs, createContext(xhrError));

        assertIsResult(response);
        assert.include(response.result, `${xhrError}\n`);
        assert.include(response.result, HINT_PHRASE);
      });

      it('does not add the hint when a dynamic import fails', async () => {
        const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
        const importError = 'Error: Failed to fetch dynamically imported module: https://example.com/module.js';
        const response = await tool.handler(defaultArgs, createContext(importError));

        assertIsResult(response);
        assert.strictEqual(response.result, importError);
      });

      it('does not add the hint when an XMLHttpRequest fails for a reason unrelated to the network', async () => {
        const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
        const stateError =
            'Error: Failed to execute \'send\' on \'XMLHttpRequest\': The object\'s state must be OPENED.';
        const response = await tool.handler(defaultArgs, createContext(stateError));

        assertIsResult(response);
        assert.strictEqual(response.result, stateError);
      });

      it('does not add the hint to returned data that contains a network error message', async () => {
        const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
        const response = await tool.handler(defaultArgs, createContext('\'Failed to fetch reviews\''));

        assertIsResult(response);
        assert.strictEqual(response.result, '\'Failed to fetch reviews\'');
      });
    });

    it('explains that network access is blocked without pointing to the network tools in V1', async () => {
      const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
      const response = await tool.handler(defaultArgs, createContext('Error: Failed to fetch'));

      assertIsResult(response);
      assert.include(response.result, 'Error: Failed to fetch\n');
      assert.include(response.result, HINT_PHRASE);
      assert.notInclude(response.result, 'listNetworkRequests');
      assert.notInclude(response.result, 'learnSkills');
    });
  });

  describe('isolated world', () => {
    const ISOLATED_WORLD_HINT =
        'JavaScript run by this tool executes in an isolated world: it shares the page DOM, while globals, framework instances, and customElements defined by page scripts cannot be read. If this identifier is defined by page scripts, do not assume it is missing; inspect DOM attributes, <script> tags, or loaded sources instead.';

    const defaultArgs = {
      explanation: 'Check page globals',
      title: 'Checking page globals',
      code: 'const data = sap.ui.getCore();',
    };

    it('documents the isolated-world constraint in the code parameter description', () => {
      const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
      assert.include(
          tool.parameters.properties.code.description,
          '**CRITICAL** Code runs in an isolated world: it shares the page DOM, while globals, framework instances, and `customElements` defined by page scripts cannot be read.',
      );
    });

    it('appends the isolated-world hint to stack-annotated ReferenceError output', async () => {
      const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
      const wrappedCode = `async function ($0, data) {\n  try {\n    ${
          defaultArgs.code}\n  } catch (error) {\n    return error;\n  }\n}`;
      const referenceError = AiAssistance.EvaluateAction.EvaluateAction.stringifyError(
          {
            message: 'sap is not defined',
            stack: 'ReferenceError: sap is not defined\n    at async <anonymous> (<anonymous>:3:18)',
          },
          wrappedCode,
      );
      const response = await tool.handler(defaultArgs, createContext(referenceError));

      assertIsResult(response);
      assert.strictEqual(
          response.result,
          `Error: executing the line "const data = sap.ui.getCore();" failed with the following error:\nsap is not defined\n${
              ISOLATED_WORLD_HINT}`,
      );
    });

    it('appends the isolated-world hint to single-line ReferenceError output', async () => {
      const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
      const referenceError =
          AiAssistance.EvaluateAction.EvaluateAction.stringifyError({message: 'sap is not defined'}, defaultArgs.code);
      const response = await tool.handler(defaultArgs, createContext(referenceError));

      assertIsResult(response);
      assert.strictEqual(response.result, `Error: sap is not defined\n${ISOLATED_WORLD_HINT}`);
    });

    it('leaves non-ReferenceError error output unchanged', async () => {
      const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
      const typeError =
          'Error: executing the line "el.foo()" failed with the following error:\nCannot read properties of null (reading \'foo\')';
      const response = await tool.handler(defaultArgs, createContext(typeError));

      assertIsResult(response);
      assert.strictEqual(response.result, typeError);
    });

    it('leaves normal returned string data unchanged', async () => {
      const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
      const returnedString = '\'Error: sap is not defined\'';
      const response = await tool.handler(defaultArgs, createContext(returnedString));

      assertIsResult(response);
      assert.strictEqual(response.result, returnedString);
    });
  });

  it('appends stop-retry guidance when execJs fails to resolve the remote object', async () => {
    const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
    const context = createContext('');
    context.execJs = sinon.stub().rejects(
        new Error('Cannot execute JavaScript because remote object cannot be resolved'),
    );

    const response = await tool.handler(
        {
          explanation: 'Inspect page state',
          title: 'Inspecting page state',
          code: 'const data = document.title;',
        },
        context,
    );

    assertIsResult(response);
    assert.isString(response.result);
    assert.include(response.result, 'Error: Cannot execute JavaScript because remote object cannot be resolved\n');
    assert.include(response.result, 'Do not retry executeJavaScript');
  });

  describe('CSSStyleDeclaration hint', () => {
    const CSS_STYLE_DECLARATION_V2_HINT =
        'To inspect CSS styles for an element, load the `styling` skill with `learnSkills` if it is not loaded yet, then use `getStyles` with specific property names.';

    const defaultArgs = {
      explanation: 'Inspect element styles',
      title: 'Inspecting element styles',
      code: 'const data = getComputedStyle($0);',
    };

    it('warns against raw CSSStyleDeclaration objects in the code parameter description without V2 tool names', () => {
      const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
      const {description} = tool.parameters.properties.code;
      assert.include(description, 'getComputedStyle()');
      assert.include(description, 'el.style');
      assert.notInclude(description, 'learnSkills');
      assert.notInclude(description, 'getStyles');
    });

    it('appends the V2 styling hint when an observation contains the CSSStyleDeclaration placeholder', async () => {
      updateHostConfig({devToolsAiV2Architecture: {enabled: true}});
      const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
      const observation = JSON.stringify({styles: AiAssistance.DOMHelpers.CSS_STYLE_DECLARATION_PLACEHOLDER});
      const response = await tool.handler(defaultArgs, createContext(observation));

      assertIsResult(response);
      assert.strictEqual(response.result, `${observation}\n${CSS_STYLE_DECLARATION_V2_HINT}`);
    });

    it('leaves an observation containing the CSSStyleDeclaration placeholder unchanged in V1', async () => {
      const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
      const observation = JSON.stringify({styles: AiAssistance.DOMHelpers.CSS_STYLE_DECLARATION_PLACEHOLDER});
      const response = await tool.handler(defaultArgs, createContext(observation));

      assertIsResult(response);
      assert.strictEqual(response.result, observation);
      assert.notInclude(response.result, 'learnSkills');
      assert.notInclude(response.result, 'getStyles');
    });

    it('leaves a normal JSON observation unchanged in V2', async () => {
      updateHostConfig({devToolsAiV2Architecture: {enabled: true}});
      const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
      const observation = '{"display":"flex"}';
      const response = await tool.handler(defaultArgs, createContext(observation));

      assertIsResult(response);
      assert.strictEqual(response.result, observation);
    });
  });

  describe('missing top-level data hint', () => {
    const MISSING_TOP_LEVEL_DATA_HINT =
        'No top-level `data` variable was assigned. Assign a top-level `data` variable directly (use top-level `await` instead of `.then()` or an IIFE; do not rely on inner `return` statements, bare expressions, or `data` declared inside a block).';

    async function runSnippet(
        code: string,
        options?: {approved?: boolean},
        observation = 'undefined',
        ): Promise<string> {
      const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
      const response = await tool.handler(
          {
            explanation: 'Inspect element',
            title: 'Inspecting element',
            code,
          },
          createContext(observation),
          options,
      );
      assertIsResult(response);
      if (typeof response.result !== 'string') {
        assert.fail('Expected string result');
      }
      return response.result;
    }

    it('documents top-level await and top-level data constraints in the code parameter description', () => {
      const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
      const {description} = tool.parameters.properties.code;
      assert.include(description, 'define a top-level `data` variable');
      assert.include(description, '**CRITICAL** Top-level `await` works directly');
      assert.include(description, 'IIFE');
      assert.include(description, 'inner `return` statements');
      assert.include(description, 'bare expression');
    });

    it('appends the missing top-level data hint for an unapproved bare expression', async () => {
      const result = await runSnippet('document.title');
      assert.strictEqual(result, `undefined\n${MISSING_TOP_LEVEL_DATA_HINT}`);
    });

    it('appends the missing top-level data hint for an unapproved arrow parameter named data', async () => {
      const result = await runSnippet('data => data.id');
      assert.strictEqual(result, `undefined\n${MISSING_TOP_LEVEL_DATA_HINT}`);
    });

    it('does not append the missing top-level data hint when unapproved top-level data evaluates to undefined',
       async () => {
         const result = await runSnippet('const data = $0?.dataset.missing;');
         assert.strictEqual(result, 'undefined');
       });

    it('does not append the missing top-level data hint for an unapproved multiline top-level data assignment',
       async () => {
         const result = await runSnippet('const data =\n  $0?.dataset.missing;');
         assert.strictEqual(result, 'undefined');
       });

    it('does not append the missing top-level data hint for unapproved uniformly indented top-level data', async () => {
      const result = await runSnippet('  const el = $0;\n  const data = el?.id;');
      assert.strictEqual(result, 'undefined');
    });

    it('does not append the missing top-level data hint for unapproved hoisted top-level data assigned in a branch',
       async () => {
         const result = await runSnippet('let data;\nif ($0) {\n  data = $0.dataset.missing;\n}');
         assert.strictEqual(result, 'undefined');
       });

    it('appends the missing top-level data hint when hoisted top-level data is shadowed inside a branch', async () => {
      const result = await runSnippet('let data;\nif ($0) {\n  const data = $0.id;\n}');
      assert.strictEqual(result, `undefined\n${MISSING_TOP_LEVEL_DATA_HINT}`);
    });

    it('appends the missing top-level data hint when hoisted top-level data is assigned inside then', async () => {
      const result = await runSnippet('let data;\ndoWork().then(r => { data = r; });');
      assert.strictEqual(result, `undefined\n${MISSING_TOP_LEVEL_DATA_HINT}`);
    });

    it('appends the missing top-level data hint when hoisted top-level data is never assigned and only a data property is written',
       async () => {
         const result = await runSnippet('let data;\ntextNode.data = \'x\';');
         assert.strictEqual(result, `undefined\n${MISSING_TOP_LEVEL_DATA_HINT}`);
       });

    it('does not append the missing top-level data hint for an approved plain void mutation', async () => {
      const result = await runSnippet('$0.style.color = \'red\';', {approved: true});
      assert.strictEqual(result, 'undefined');
    });

    it('does not append the missing top-level data hint for an approved arrow callback with a bare return guard and regex groups',
       async () => {
         const result = await runSnippet(
             'els.forEach(el => { if (!el) return; el.textContent = el.textContent.replace(/(foo)(bar)/, \'$1-$2\'); });',
             {approved: true},
         );
         assert.strictEqual(result, 'undefined');
       });

    it('does not append the missing top-level data hint for an approved semicolon-less bare return across lines',
       async () => {
         const result = await runSnippet('if (!el)\n  return\nel.click();', {approved: true});
         assert.strictEqual(result, 'undefined');
       });

    it('does not append the missing top-level data hint for an approved mutation containing return in a string literal',
       async () => {
         const result = await runSnippet('$0.textContent = \'click to return home\';', {approved: true});
         assert.strictEqual(result, 'undefined');
       });

    it('appends the missing top-level data hint for an approved IIFE with an inner value return', async () => {
      const result = await runSnippet('(function() { $0.click(); return $0.id; })()', {approved: true});
      assert.strictEqual(result, `undefined\n${MISSING_TOP_LEVEL_DATA_HINT}`);
    });

    it('appends the missing top-level data hint for approved nested const data', async () => {
      const result = await runSnippet('if ($0) {\n  const data = $0.id;\n}', {approved: true});
      assert.strictEqual(result, `undefined\n${MISSING_TOP_LEVEL_DATA_HINT}`);
    });

    it('appends the missing top-level data hint for an approved un-awaited async IIFE assigning bare data', async () => {
      const result = await runSnippet(
          '(async () => {\n  $0.click();\n  await new Promise(r => setTimeout(r, 100));\n  data = {id: $0.id};\n})();',
          {approved: true},
      );
      assert.strictEqual(result, `undefined\n${MISSING_TOP_LEVEL_DATA_HINT}`);
    });

    it('appends the missing top-level data hint for an approved un-awaited then chain', async () => {
      const result = await runSnippet('doWork().then(r => { console.log(r); });', {approved: true});
      assert.strictEqual(result, `undefined\n${MISSING_TOP_LEVEL_DATA_HINT}`);
    });

    it('does not append the missing top-level data hint when the observation is not undefined', async () => {
      const result = await runSnippet('(function() { return document.title; })()', undefined, '\'ok\'');
      assert.strictEqual(result, '\'ok\'');
    });
  });

  describe('origin locking', () => {
    function createContext(
        originLock: AiAssistance.Tool.OriginLockState,
        executionNode: SDK.DOMModel.DOMNode|null = element,
    ) {
      const getExecutionContextNode = sinon.stub().returns(executionNode);
      const mockExecJs = sinon.stub().resolves('{"success": true}');
      const mockScope = {
        install: sinon.stub().resolves(),
        uninstall: sinon.stub().resolves(),
      };
      return {
        context: {
          getExecutionContextNode,
          execJs: mockExecJs,
          changeManager:
              new AiAssistance.ChangeManager.ChangeManager(sinon.createStubInstance(SDK.TargetManager.TargetManager)),
          createExtensionScope: sinon.stub().returns(mockScope),
          getOriginLock: () => originLock,
        },
        getExecutionContextNode,
        mockExecJs,
      };
    }

    const defaultArgs = {
      explanation: 'Check element',
      title: 'Title',
      code: 'console.log("hello")',
    };

    it('successfully executes JS code when node matches established origin', async () => {
      const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
      element.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'));
      const {context, mockExecJs} = createContext(
          {status: 'ESTABLISHED_ORIGIN', origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com')});

      const response = await tool.handler(defaultArgs, context);

      assertIsResult(response);
      assert.strictEqual(response.result, '{"success": true}');
      sinon.assert.calledOnce(mockExecJs);
    });

    it('returns error when node origin does not match established origin', async () => {
      const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
      element.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create('https://attacker.example'));
      const {context, mockExecJs} = createContext(
          {status: 'ESTABLISHED_ORIGIN', origin: SDK.SecurityOrigin.SecurityOrigin.create('https://victim.example')});

      const response = await tool.handler(defaultArgs, context);

      assertIsError(response);
      assert.match(response.error, /^Error: Cannot execute JavaScript on cross-origin target\./);
      assert.include(response.error, 'https://victim.example');
      assert.notInclude(response.error, 'attacker.example');
      assert.include(response.error, 'Do not retry executeJavaScript');
      sinon.assert.notCalled(mockExecJs);
    });

    it('returns error when node origin is opaque', async () => {
      const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
      element.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.createUniqueOpaque());
      const {context, mockExecJs} = createContext(
          {status: 'ESTABLISHED_ORIGIN', origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com')});

      const response = await tool.handler(defaultArgs, context);

      assertIsError(response);
      assert.include(response.error, 'no valid security origin');
      assert.include(response.error, 'Do not retry executeJavaScript');
      assert.notInclude(response.error, 'cross-origin');
      sinon.assert.notCalled(mockExecJs);
    });

    it('returns error when node has no security origin', async () => {
      const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
      element.securityOrigin.returns(null);
      const {context, mockExecJs} = createContext(
          {status: 'ESTABLISHED_ORIGIN', origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com')});

      const response = await tool.handler(defaultArgs, context);

      assertIsError(response);
      assert.include(response.error, 'no valid security origin');
      assert.include(response.error, 'Do not retry executeJavaScript');
      assert.notInclude(response.error, 'cross-origin');
      sinon.assert.notCalled(mockExecJs);
    });

    it('returns error when origin lock is not established', async () => {
      const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
      const {context, getExecutionContextNode, mockExecJs} = createContext({status: 'UNINITIALIZED'}, null);

      const response = await tool.handler(defaultArgs, context);

      assertIsError(
          response,
          'Error: No origin established for this conversation. Do not retry executeJavaScript; ask the user to start a new chat.',
      );
      sinon.assert.notCalled(getExecutionContextNode);
      sinon.assert.notCalled(mockExecJs);
    });

    it('returns error when cross-origin navigation occurred', async () => {
      const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
      const {context, getExecutionContextNode, mockExecJs} = createContext({status: 'BLOCKED_BY_NAVIGATION'}, null);

      const response = await tool.handler(defaultArgs, context);

      assertIsError(
          response,
          'Error: Cross-origin access blocked due to navigation. Do not retry executeJavaScript; ask the user to start a new chat.',
      );
      sinon.assert.notCalled(getExecutionContextNode);
      sinon.assert.notCalled(mockExecJs);
    });

    it('returns error when established origin is opaque', async () => {
      const tool = new AiAssistance.ExecuteJavaScript.ExecuteJavaScriptTool();
      const {context, getExecutionContextNode, mockExecJs} = createContext(
          {status: 'ESTABLISHED_ORIGIN', origin: SDK.SecurityOrigin.SecurityOrigin.createUniqueOpaque()},
          null,
      );

      const response = await tool.handler(defaultArgs, context);

      assertIsError(
          response,
          'Error: No origin available or not allowed. Do not retry executeJavaScript; ask the user to start a new chat.',
      );
      sinon.assert.notCalled(getExecutionContextNode);
      sinon.assert.notCalled(mockExecJs);
    });
  });
});

// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../../core/common/common.js';
import * as AIAssistanceModel from '../../../models/ai_assistance/ai_assistance.js';
import {
  assertScreenshot,
  querySelectorErrorOnMissing,
  renderElementIntoDOM,
} from '../../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import type * as Buttons from '../../../ui/components/buttons/buttons.js';
import type * as MarkdownView from '../../../ui/components/markdown_view/markdown_view.js';
import * as Lit from '../../../ui/lit/lit.js';
import * as AiAssistance from '../ai_assistance.js';

import permissionPromptStyles from './permissionPrompt.css.js';

const {html} = Lit;

describe('renderApprovalDescription', () => {
  function renderDescription(description: string): HTMLElement {
    const target = document.createElement('div');
    Lit.render(AiAssistance.PermissionPrompt.renderApprovalDescription(description), target);
    return target;
  }

  it('leaves plain text without backticks unchanged', () => {
    const input = 'This code may modify page content.';
    const target = renderDescription(input);

    assert.lengthOf(target.querySelectorAll('code'), 0);
    assert.strictEqual(target.textContent, input);
  });

  it('renders multiple backtick spans as code elements', () => {
    const target = renderDescription('Read keys `fieldstone:theme`, `auth_token` on http://localhost:4321.');

    const codeElements = Array.from(target.querySelectorAll('code'));
    assert.deepEqual(codeElements.map(el => el.textContent), ['fieldstone:theme', 'auth_token']);
    assert.strictEqual(target.textContent, 'Read keys fieldstone:theme, auth_token on http://localhost:4321.');
  });

  it('escapes HTML inside backtick spans as literal text', () => {
    const target = renderDescription('Read key `<img src=x onerror=alert(1)>` on https://example.com.');

    const codeElements = Array.from(target.querySelectorAll('code'));
    assert.lengthOf(codeElements, 1);
    assert.strictEqual(codeElements[0].textContent, '<img src=x onerror=alert(1)>');
    assert.lengthOf(target.querySelectorAll('img'), 0);
  });

  it('renders non-codespan Markdown and raw HTML verbatim as plain text', () => {
    const input = 'Allow **bold** [click](https://evil.com) <b>raw</b> and\n\n# heading';
    const target = renderDescription(input);

    assert.isNull(target.querySelector('strong, a, devtools-link, b, h1'));
    assert.strictEqual(target.textContent, input);
  });

  it('degrades unmatched backticks inside a key to plain text', () => {
    const target = renderDescription('Read key `foo`bar` on https://example.com.');

    const codeElements = Array.from(target.querySelectorAll('code'));
    assert.deepEqual(codeElements.map(el => el.textContent), ['foo']);
    assert.strictEqual(target.textContent, 'Read key foobar` on https://example.com.');
  });
});

describe('PermissionPrompt', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  const PAGE_TOOL_ACTION: AIAssistanceModel.Tool.PageToolAction = {
    kind: 'page-tool',
    name: 'search_books',
    origin: 'https://example.com',
    argumentsJson: '{"query": "dune"}',
  };
  const HOSTILE_NAME = 'a` **b**\u202E [c](https://evil.example)\u0000\n `d';
  const LARGE_JSON = JSON.stringify({items: Array.from({length: 500}, (_, i) => i)}, null, 2);

  function createStep(dialog: Partial<AiAssistance.ChatMessage.ConfirmSideEffectDialog> = {}):
      AiAssistance.ChatMessage.Step {
    return {
      state: {
        type: 'needs_approval',
        sideEffectDialog: {
          description: 'The AI wants to read the cookie "session" on https://example.com.',
          permissionTitle: 'Allow reading cookie values?',
          permissionPrompt: AIAssistanceModel.Tool.PermissionPrompt.ALLOW_ONCE,
          onAnswer: () => {},
          ...dialog,
        },
      },
      title: 'Reading cookie values and metadata',
      action: {kind: 'call', code: 'getCookieValues({cookieNames: ["session"]})'},
    };
  }

  function renderPrompt(step: AiAssistance.ChatMessage.Step, target = document.createElement('div')): HTMLElement {
    Lit.render(html`<style>${permissionPromptStyles}</style>${
                   AiAssistance.PermissionPrompt.renderPermissionPrompt(step, 'Disclaimer text')}`,
               target);
    return target;
  }

  function getButtons(target: HTMLElement): Buttons.Button.Button[] {
    return Array.from(target.querySelectorAll<Buttons.Button.Button>('.permission-prompt devtools-button'));
  }

  it('renders nothing for a step that does not need approval', () => {
    const target = renderPrompt({state: {type: 'completed'}, action: {kind: 'call', code: 'getCookieValues()'}});
    assert.isNull(target.querySelector('.permission-prompt'));
  });

  it('renders the title and description', () => {
    const target = renderPrompt(createStep());

    const prompt = querySelectorErrorOnMissing(target, '.permission-prompt');
    assert.strictEqual(prompt.querySelector('.permission-prompt-title')?.textContent, 'Allow reading cookie values?');
    assert.include(prompt.querySelector('.permission-prompt-description')?.textContent,
                   'The AI wants to read the cookie "session"');
  });

  it('renders inline code elements inside the permission prompt description', () => {
    const target = renderPrompt(createStep({description: 'Read `session` on https://example.com.'}));

    const description = querySelectorErrorOnMissing(target, '.permission-prompt-description');
    const codeElements = Array.from(description.querySelectorAll('code'));
    assert.deepEqual(codeElements.map(el => el.textContent), ['session']);
    assert.notInclude(description.textContent ?? '', '`');
  });

  it('does not render a code block for tools that do not execute JavaScript', () => {
    const target = renderPrompt(createStep());
    assert.isNull(target.querySelector('devtools-code-block'));
  });

  it('renders the code block for tools that execute JavaScript', () => {
    const target = renderPrompt({...createStep(), action: {kind: 'javascript', code: 'document.title = "Hello";'}});

    const codeBlock = querySelectorErrorOnMissing<HTMLElement&{code: string}>(target, 'devtools-code-block');
    assert.strictEqual(codeBlock.code, 'document.title = "Hello";');
    assert.strictEqual(codeBlock.shadowRoot?.querySelector('.heading-text')?.textContent, 'Code to execute');
    assert.include(codeBlock.shadowRoot?.querySelector('.notice')?.textContent, 'Use code snippets with caution');
  });

  it('renders a sanitized, bidi-isolated tool name without Markdown parsing', () => {
    const target = document.createElement('div');
    renderElementIntoDOM(target);
    renderPrompt({...createStep(), action: {...PAGE_TOOL_ACTION, name: HOSTILE_NAME}}, target);

    const call = querySelectorErrorOnMissing(target, '.page-tool-call');
    const codeElements = Array.from(call.querySelectorAll('code'));
    const cleanedName = 'a` **b** [c](https://evil.example) `d';
    assert.lengthOf(codeElements, 1);
    assert.strictEqual(codeElements[0].textContent, cleanedName);
    assert.strictEqual(getComputedStyle(codeElements[0]).unicodeBidi, 'isolate');
    assert.isNull(call.querySelector('strong, a, devtools-link'));
    assert.strictEqual(call.textContent, `${cleanedName} on https://example.com`);
  });

  it('truncates a tool name at 128 UTF-16 code units without splitting combining marks', () => {
    const name = `${'a'.repeat(126)}b${'\u0301'.repeat(10)}`;
    const target = renderPrompt({...createStep(), action: {...PAGE_TOOL_ACTION, name}});

    const code = querySelectorErrorOnMissing(target, '.page-tool-call code');
    assert.strictEqual(code.textContent, `${'a'.repeat(126)}…`);
  });

  it('wraps a long origin inside the prompt', () => {
    const target = document.createElement('div');
    renderElementIntoDOM(target, {width: 300});
    renderPrompt({...createStep(), action: {...PAGE_TOOL_ACTION, origin: `https://${'a'.repeat(200)}.example`}},
                 target);

    const call = querySelectorErrorOnMissing(target, '.page-tool-call');
    assert.strictEqual(call.scrollWidth, call.clientWidth);
  });

  it('limits the height of the tool arguments block', () => {
    const target = document.createElement('div');
    renderElementIntoDOM(target);
    renderPrompt({...createStep(), action: {...PAGE_TOOL_ACTION, argumentsJson: LARGE_JSON}}, target);

    const codeBlock = querySelectorErrorOnMissing<MarkdownView.CodeBlock.CodeBlock>(
        target,
        'devtools-code-block.page-tool-arguments',
    );
    assert.strictEqual(codeBlock.code, LARGE_JSON);
    assert.strictEqual(codeBlock.header, 'Tool arguments');
    assert.strictEqual(
        getComputedStyle(codeBlock).getPropertyValue('--code-block-max-code-height').trim(),
        '112px',
    );
  });

  it('falls back to a generic title when the tool has none', () => {
    const target = renderPrompt(createStep({permissionTitle: undefined}));
    assert.strictEqual(target.querySelector('.permission-prompt-title')?.textContent, 'Allow this action?');
  });

  it('offers "No" and "Yes, allow this time" for ALLOW_ONCE', () => {
    const onAnswer = sinon.stub();
    const target = renderPrompt(createStep({onAnswer}));

    const buttons = getButtons(target);
    assert.deepEqual(buttons.map(b => b.textContent?.trim()), ['No', 'Yes, allow this time']);

    buttons[0].click();
    buttons[1].click();
    assert.deepEqual(onAnswer.args.map(([decision]) => decision), [
      AIAssistanceModel.Tool.PermissionDecision.REJECT,
      AIAssistanceModel.Tool.PermissionDecision.ALLOW_ONCE,
    ]);
  });

  it('offers "No", "Yes, and always allow" and "Yes, allow this time" for ALLOW_ONCE_OR_ALWAYS', () => {
    const onAnswer = sinon.stub();
    const target = renderPrompt(createStep({
      onAnswer,
      permissionPrompt: AIAssistanceModel.Tool.PermissionPrompt.ALLOW_ONCE_OR_ALWAYS,
    }));

    const buttons = getButtons(target);
    assert.deepEqual(buttons.map(b => b.textContent?.trim()), ['No', 'Yes, and always allow', 'Yes, allow this time']);

    buttons[1].click();
    sinon.assert.calledOnceWithExactly(onAnswer, AIAssistanceModel.Tool.PermissionDecision.ALLOW_ALWAYS);
  });

  it('sets dedicated visual logging contexts on the prompt and buttons', () => {
    const target = renderPrompt(createStep({
      permissionPrompt: AIAssistanceModel.Tool.PermissionPrompt.ALLOW_ONCE_OR_ALWAYS,
    }));

    const prompt = querySelectorErrorOnMissing(target, '.permission-prompt');
    assert.strictEqual(prompt.getAttribute('jslog'), 'Section; context: ai-permission-prompt');

    const buttons = getButtons(target);
    assert.deepEqual(
        buttons.map(b => b.jslogContext),
        [
          'ai-permission-reject',
          'ai-permission-allow-always',
          'ai-permission-allow-once',
        ],
    );
  });

  it('focuses the "No" button when the prompt appears', async () => {
    const target = document.createElement('div');
    renderElementIntoDOM(target);
    renderPrompt(createStep(), target);
    // Focus is moved in a microtask, after the prompt is attached to the document.
    await Promise.resolve();

    const [noButton] = getButtons(target);
    assert.strictEqual(noButton.textContent?.trim(), 'No');
    assert.strictEqual(document.activeElement, noButton);
  });

  it('keeps the focus where it was on the next render', async () => {
    const step = createStep();
    const target = document.createElement('div');
    renderElementIntoDOM(target);
    renderPrompt(step, target);
    await Promise.resolve();

    const [, yesButton] = getButtons(target);
    yesButton.focus();
    assert.strictEqual(document.activeElement, yesButton);

    renderPrompt(step, target);
    await Promise.resolve();
    assert.strictEqual(document.activeElement, yesButton);
  });

  it('focuses the "No" button when a new prompt replaces the previous one', async () => {
    const target = document.createElement('div');
    renderElementIntoDOM(target);
    renderPrompt(createStep(), target);
    await Promise.resolve();

    const [, yesButton] = getButtons(target);
    yesButton.focus();
    assert.strictEqual(document.activeElement, yesButton);

    renderPrompt(createStep({description: 'The AI wants to read localStorage on https://example.com.'}), target);
    await Promise.resolve();
    const [noButton] = getButtons(target);
    assert.strictEqual(document.activeElement, noButton);
  });

  it('renders the data disclaimer', () => {
    const target = renderPrompt(createStep());

    const footer = querySelectorErrorOnMissing(target, '.permission-prompt-footer');
    const links = Array.from(footer.querySelectorAll(':scope > button.link'));
    assert.deepEqual(links.map(link => link.textContent), ['Relevant data', 'settings']);
    assert.include(footer.textContent, 'is sent to Google');
    assert.include(footer.textContent, 'Change permissions in settings at any time.');
  });

  it('reveals the always allowed tools setting when "settings" is clicked', () => {
    const reveal = sinon.stub(Common.Revealer.RevealerRegistry.instance(), 'reveal').resolves();
    const target = renderPrompt(createStep());

    const links = Array.from(target.querySelectorAll<HTMLElement>('.permission-prompt-footer > button.link'));
    links[1].click();

    const setting = Common.Settings.Settings.instance().resolve(
        AIAssistanceModel.AlwaysAllowedTools.alwaysAllowedToolsSettingDescriptor);
    sinon.assert.calledOnceWithExactly(reveal, setting, false);
  });

  it('renders the ALLOW_ONCE prompt', async () => {
    const target = document.createElement('div');
    renderElementIntoDOM(target, {includeCommonStyles: true});
    renderPrompt(createStep(), target);
    await assertScreenshot('ai_assistance/permission_prompt_allow_once.png');
  });

  it('renders the ALLOW_ONCE_OR_ALWAYS prompt', async () => {
    const target = document.createElement('div');
    renderElementIntoDOM(target, {includeCommonStyles: true});
    renderPrompt(createStep({
                   permissionPrompt: AIAssistanceModel.Tool.PermissionPrompt.ALLOW_ONCE_OR_ALWAYS,
                 }),
                 target);
    await assertScreenshot('ai_assistance/permission_prompt_allow_once_or_always.png');
  });

  it('renders the prompt with the JavaScript code to execute', async () => {
    const target = document.createElement('div');
    renderElementIntoDOM(target, {includeCommonStyles: true});
    renderPrompt({
      ...createStep({
        description: 'AI assistance wants to change the document title.',
        permissionTitle: 'Allow executing JavaScript?',
      }),
      action: {kind: 'javascript', code: 'document.title = "Hello";'},
    },
                 target);
    await assertScreenshot('ai_assistance/permission_prompt_javascript_code.png');
  });
});

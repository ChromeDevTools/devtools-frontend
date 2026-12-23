// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import type * as Platform from '../../core/platform/platform.js';
import {dispatchClickEvent, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import * as Lit from '../lit/lit.js';

import * as UI from './legacy.js';

const {html} = Lit;

describe('TextPromptElement', () => {
  setupLocaleHooks();
  let container: HTMLDivElement;
  beforeEach(() => {
    container = document.createElement('div');
    renderElementIntoDOM(container);
  });

  function renderPrompt(template: Lit.LitTemplate): UI.TextPrompt.TextPromptElement {
    Lit.render(template, container);
    const element = container.querySelector('devtools-prompt');
    assert.exists(element);
    return element;
  }

  it('renders its contents', async () => {
    const prompt = renderPrompt(html`<devtools-prompt>Initial content</devtools-prompt>`);
    assert.strictEqual(prompt.innerText, 'Initial content');
  });

  it('turns into a text input when starting to edit', async () => {
    const prompt = renderPrompt(html`<devtools-prompt>Initial content</devtools-prompt>`);
    prompt.setAttribute('editing', 'true');

    assert.strictEqual(prompt.innerText, '');
    assert.strictEqual(prompt.deepInnerText(), 'Initial content');

    const placeholder = prompt.shadowRoot?.querySelector('[contenteditable]');
    assert.exists(placeholder);
    assert.strictEqual(placeholder.textContent, 'Initial content');
    assert.strictEqual(window.getSelection()?.toString(), 'Initial content');
  });

  it('sends commit events', () => {
    const prompt = renderPrompt(html`<devtools-prompt>Initial content</devtools-prompt>`);
    prompt.setAttribute('editing', 'true');

    const listener = sinon.stub<[Event]>();
    prompt.addEventListener('commit', listener);

    const placeholder = prompt.shadowRoot?.querySelector('[contenteditable]');
    assert.exists(placeholder);
    placeholder.textContent = 'New content';
    placeholder.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
    sinon.assert.calledOnce(listener);
    assert.instanceOf(listener.args[0][0], UI.TextPrompt.TextPromptElement.CommitEvent);
    assert.strictEqual(listener.args[0][0].detail, 'New content');
  });

  it('sends cancel events', () => {
    const prompt = renderPrompt(html`<devtools-prompt>Initial content</devtools-prompt>`);
    prompt.setAttribute('editing', 'true');

    const listener = sinon.stub<[Event]>();
    prompt.addEventListener('cancel', listener);

    const placeholder = prompt.shadowRoot?.querySelector('[contenteditable]');
    assert.exists(placeholder);
    placeholder.textContent = 'New content';
    placeholder.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));
    sinon.assert.calledOnce(listener);
  });

  it('enters editing mode when connected to the DOM', () => {
    const prompt = document.createElement('devtools-prompt') as UI.TextPrompt.TextPromptElement;
    prompt.textContent = 'Initial content';
    prompt.setAttribute('editing', 'true');

    container.appendChild(prompt);

    const placeholder = prompt.shadowRoot?.querySelector('[contenteditable]');
    assert.exists(placeholder);
    assert.strictEqual(placeholder.textContent, 'Initial content');
  });

  function stubSuggestBox() {
    const {resolve, promise} = Promise.withResolvers<UI.SuggestBox.Suggestion[]>();
    const suggestBoxStub = sinon.stub(UI.SuggestBox.SuggestBox.prototype, 'updateSuggestions');
    suggestBoxStub.callsFake((_, suggestions) => {
      suggestBoxStub.restore();
      resolve(suggestions);
    });
    return promise;
  }

  it('shows completions', async () => {
    const prompt = renderPrompt(html`
      <devtools-prompt completions=completion-id></devtools-prompt>
      <datalist id=completion-id>
        <option>suggestion</option>
        <option>another</option>
      </datalist>`);
    const suggestBoxPromise = stubSuggestBox();
    prompt.setAttribute('editing', '');

    const suggestions = await suggestBoxPromise;
    assert.deepEqual(suggestions, [{text: 'suggestion'}, {text: 'another'}]);
  });

  it('allows attaching a completions datalist just-in-time', async () => {
    // Initial render
    renderPrompt(html`
      <devtools-prompt></devtools-prompt>
      <datalist id=completion-id>
        <option>suggestion</option>
        <option>another</option>
      </datalist>`);

    // Event handler to attch the completions datalist by setting the completions attribute
    const setCompletions = () => renderPrompt(html`
        <devtools-prompt
          editing
          completions=completion-id
          ></devtools-prompt>
        <datalist id=completion-id>
          <option>suggestion</option>
          <option>another</option>
        </datalist>`);

    const suggestBoxStub = stubSuggestBox();
    // Start editing to trigger the suggest box
    renderPrompt(html`
        <devtools-prompt
          editing
          @beforeautocomplete=${setCompletions}
          ></devtools-prompt>
        ></devtools-prompt>
        <datalist id=completion-id>
          <option>suggestion</option>
          <option>another</option>
        </datalist>`);
    const suggestions = await suggestBoxStub;
    assert.deepEqual(suggestions, [{text: 'suggestion'}, {text: 'another'}]);
  });

  it('allows updating completions content just-in-time', async () => {
    // Initial render
    renderPrompt(html`
      <devtools-prompt></devtools-prompt>
      <datalist id=completion-id>
        <option>suggestion</option>
        <option>another</option>
      </datalist>`);

    // Event handler to update the contents of the completions datalist
    const setCompletions = () => renderPrompt(html`
        <devtools-prompt
          editing
          completions=completion-id
          ></devtools-prompt>
      <datalist id=completion-id>
        <option>modified and removed</option>
      </datalist>`);

    const suggestBoxStub = stubSuggestBox();
    // Start editing to trigger the suggest box
    renderPrompt(html`
        <devtools-prompt
          editing
          completions=completion-id
          @beforeautocomplete=${setCompletions}
          ></devtools-prompt>
        ></devtools-prompt>
        <datalist id=completion-id>
          <option>suggestion</option>
          <option>another</option>
        </datalist>`);
    const suggestions = await suggestBoxStub;
    assert.deepEqual(suggestions, [{text: 'modified and removed'}]);
  });

  it('supports custom validation', async () => {
    const prompt = renderPrompt(html`<devtools-prompt editing></devtools-prompt>`);
    container.style.display = 'flex';
    container.style.alignItems = 'center';
    container.style.justifyContent = 'center';
    container.style.height = '600px';
    container.style.width = '800px';
    const listener = sinon.stub();
    prompt.addEventListener('commit', listener);
    prompt.validator = text => text === 'invalid' ? 'Error' as Platform.UIString.LocalizedString : null;

    const placeholder = prompt.shadowRoot!.querySelector('[contenteditable]') as HTMLElement;
    assert.exists(placeholder);
    placeholder.textContent = 'invalid';
    placeholder.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));

    sinon.assert.notCalled(listener);
    assert.isTrue(prompt.matches(':invalid'));

    placeholder.textContent = 'valid';
    placeholder.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));

    sinon.assert.called(listener);
  });

  it('clears validation on input', async () => {
    const prompt = renderPrompt(html`<devtools-prompt editing></devtools-prompt>`);
    prompt.validator = () => 'Error' as Platform.UIString.LocalizedString;

    const placeholder = prompt.shadowRoot!.querySelector('[contenteditable]') as HTMLElement;
    assert.exists(placeholder);
    placeholder.textContent = 'invalid';
    placeholder.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));

    assert.isTrue(prompt.matches(':invalid'));

    placeholder.dispatchEvent(new KeyboardEvent('keydown', {key: 'a', bubbles: true}));
    assert.isFalse(prompt.matches(':invalid'));
  });

  it('cancel-on-blur', async () => {
    const prompt = renderPrompt(html`<devtools-prompt editing cancel-on-blur></devtools-prompt>`);
    const commitListener = sinon.stub();
    const cancelListener = sinon.stub();
    prompt.addEventListener('commit', commitListener);
    prompt.addEventListener('cancel', cancelListener);

    const placeholder = prompt.shadowRoot!.querySelector('[contenteditable]') as HTMLElement;
    assert.exists(placeholder);
    placeholder.textContent = 'foo';
    placeholder.blur();

    sinon.assert.notCalled(commitListener);
    sinon.assert.called(cancelListener);
  });

  it('prevents double commit when commit listener triggers a synchronous blur', async () => {
    const prompt = renderPrompt(html`<devtools-prompt editing></devtools-prompt>`);
    const commitListener = sinon.stub().callsFake(() => {
      const placeholder = prompt.shadowRoot?.querySelector('[contenteditable]') as HTMLElement | null;
      placeholder?.blur();
    });
    prompt.addEventListener('commit', commitListener);

    const placeholder = prompt.shadowRoot!.querySelector('[contenteditable]') as HTMLElement;
    assert.exists(placeholder);
    placeholder.textContent = 'foo';
    placeholder.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));

    sinon.assert.calledOnce(commitListener);
  });

  it('uses the value attribute when starting to edit instead of innerText', async () => {
    const prompt = renderPrompt(html`<devtools-prompt value=${'Value content'}>Initial content</devtools-prompt>`);
    prompt.setAttribute('editing', 'true');

    assert.strictEqual(prompt.innerText, '');
    assert.strictEqual(prompt.deepInnerText(), 'Value content');

    const placeholder = prompt.shadowRoot?.querySelector('[contenteditable]');
    assert.exists(placeholder);
    assert.strictEqual(placeholder.textContent, 'Value content');
    assert.strictEqual(window.getSelection()?.toString(), 'Value content');
  });

  it('allows setting value attribute dynamically', async () => {
    const prompt = renderPrompt(html`<devtools-prompt>Initial content</devtools-prompt>`);
    prompt.setAttribute('value', 'Updated value');
    assert.strictEqual(prompt.getAttribute('value'), 'Updated value');

    prompt.setAttribute('editing', 'true');
    const placeholder = prompt.shadowRoot?.querySelector('[contenteditable]');
    assert.exists(placeholder);
    assert.strictEqual(placeholder.textContent, 'Updated value');
  });

  it('focuses when slotted asynchronously after connection', async () => {
    const host = document.createElement('div');
    const shadow = host.attachShadow({mode: 'open'});
    const observer = new MutationObserver(() => {
      const slot = document.createElement('slot');
      slot.name = 'item';
      shadow.appendChild(slot);
    });
    observer.observe(host, {childList: true});
    container.appendChild(host);

    const wrapper = document.createElement('div');
    wrapper.setAttribute('slot', 'item');
    const prompt = document.createElement('devtools-prompt') as UI.TextPrompt.TextPromptElement;
    prompt.setAttribute('editing', '');
    prompt.textContent = 'Async item';
    wrapper.appendChild(prompt);
    host.appendChild(wrapper);

    await Promise.resolve();
    await Promise.resolve();
    observer.disconnect();

    const editable = prompt.shadowRoot?.querySelector<HTMLElement>('[contenteditable]');
    assert.exists(editable);
    assert.isTrue(editable.hasFocus());
    assert.strictEqual(window.getSelection()?.toString(), 'Async item');
  });

  it('delegates focus() and re-focuses on click when blurred while editing', () => {
    const prompt = renderPrompt(html`<devtools-prompt editing>Initial</devtools-prompt>`);
    prompt.validator = () => 'Invalid' as Platform.UIString.LocalizedString;

    const editable = prompt.shadowRoot?.querySelector<HTMLElement>('[contenteditable]');
    assert.exists(editable);
    editable.blur();
    assert.isFalse(editable.hasFocus());

    prompt.focus();
    assert.isTrue(editable.hasFocus());

    editable.blur();
    assert.isFalse(editable.hasFocus());

    dispatchClickEvent(prompt);
    assert.isTrue(editable.hasFocus());
  });

  it('clears validity state when editing stops without committing', () => {
    const prompt = renderPrompt(html`<devtools-prompt editing>Invalid</devtools-prompt>`);
    prompt.validator = () => 'Invalid' as Platform.UIString.LocalizedString;

    const editable = prompt.shadowRoot?.querySelector<HTMLElement>('[contenteditable]');
    assert.exists(editable);
    editable.blur();
    assert.isTrue(prompt.matches(':invalid'));

    prompt.removeAttribute('editing');
    assert.isFalse(prompt.matches(':invalid'));
  });

  it('gives an empty editing prompt non-zero inner editable width when render-as-block is set', () => {
    const prompt = renderPrompt(
        html`<devtools-prompt style="display: block; width: 200px;" render-as-block editing></devtools-prompt>`);

    const editable = prompt.shadowRoot?.querySelector<HTMLElement>('[contenteditable]');
    assert.exists(editable);
    assert.isAbove(editable.getBoundingClientRect().width, 0);
  });
});

describe('TextPrompt', () => {
  setupLocaleHooks();
  const suggestions = ['heyoo', 'hey it\'s a suggestion', 'hey another suggestion'].map(s => ({text: s}));

  let prompt: UI.TextPrompt.TextPrompt;
  let div: HTMLDivElement;

  beforeEach(() => {
    prompt = new UI.TextPrompt.TextPrompt();
    div = document.createElement('div');
    renderElementIntoDOM(div);
    UI.GlassPane.GlassPane.setContainer(div.ownerDocument.body);
  });

  it('provides autocomplete suggestions', async () => {
    prompt.initialize(async () => suggestions);
    prompt.attachAndStartEditing(div);

    prompt.setText('hey');
    await prompt.complete();
    assert.strictEqual(prompt.textWithCurrentSuggestion(), 'heyoo');
  });

  it('uses a default suggestion for inexact matches', async () => {
    prompt.initialize(async () => suggestions);
    prompt.attachAndStartEditing(div);

    prompt.clearAutocomplete();
    prompt.setText('inexactmatch');
    await prompt.complete();
    assert.strictEqual(prompt.textWithCurrentSuggestion(), 'heyoo');
  });

  it('uses a default suggestion for a blank prompt', async () => {
    prompt.initialize(async () => suggestions);
    prompt.attachAndStartEditing(div);

    prompt.setText('');
    await prompt.complete();
    assert.strictEqual(prompt.textWithCurrentSuggestion(), 'heyoo');
  });

  it('does not suggest for a blank prompt when disabled', async () => {
    prompt.initialize(async () => suggestions);
    prompt.attachAndStartEditing(div);

    prompt.disableDefaultSuggestionForEmptyInput();
    prompt.setText('');
    await prompt.complete();
    assert.strictEqual(prompt.textWithCurrentSuggestion(), '');
  });

  it('passes expression and query to the suggestion provider', async () => {
    let expression, query;
    prompt.initialize(async (e, q) => {
      expression = e;
      query = q;
      return suggestions;
    });
    prompt.attachAndStartEditing(div);

    prompt.setText('the expression and query');
    await prompt.complete();
    assert.strictEqual(prompt.text(), 'the expression and query');
    assert.strictEqual(expression, 'the expression and ');
    assert.strictEqual(query, 'query');
  });

  it('updates hint as user types', async () => {
    const suggestions = [{text: 'testTextPrompt'}];
    prompt.initialize(async (expression, query) => suggestions.filter(s => s.text.startsWith(query)));
    prompt.attachAndStartEditing(div);

    prompt.setText('testT');
    await prompt.complete();
    assert.strictEqual(prompt.textWithCurrentSuggestion(), 'testTextPrompt');

    prompt.setText('testTe');
    await prompt.complete();
    assert.strictEqual(prompt.textWithCurrentSuggestion(), 'testTextPrompt');

    prompt.setText('testTez');
    await prompt.complete();
    assert.strictEqual(prompt.textWithCurrentSuggestion(), 'testTez');

    prompt.setText('testTe');
    await prompt.complete();
    assert.strictEqual(prompt.textWithCurrentSuggestion(), 'testTextPrompt');

    prompt.setText('something_before testT');
    await prompt.complete();
    assert.strictEqual(prompt.textWithCurrentSuggestion(), 'something_before testTextPrompt');
  });

  it('uses textbox role when completions are not initialized', () => {
    prompt.attachAndStartEditing(div);
    prompt.setPlaceholder('Filter');

    assert.strictEqual(div.getAttribute('role'), 'textbox');
    assert.strictEqual(div.getAttribute('aria-placeholder'), 'Filter');
    assert.isFalse(div.hasAttribute('aria-autocomplete'));
    assert.isFalse(div.hasAttribute('aria-haspopup'));
    assert.isFalse(div.hasAttribute('aria-expanded'));

    prompt.initialize(async () => suggestions);
    assert.strictEqual(div.getAttribute('role'), 'combobox');
    assert.isFalse(div.hasAttribute('aria-placeholder'));
    assert.strictEqual(div.getAttribute('aria-label'), 'Filter');
    assert.strictEqual(div.getAttribute('aria-autocomplete'), 'both');
    assert.strictEqual(div.getAttribute('aria-haspopup'), 'listbox');
    assert.strictEqual(div.getAttribute('aria-expanded'), 'false');
  });

  it('sets and cleans up combobox ARIA attributes for autocomplete', async () => {
    prompt.initialize(async () => suggestions);
    prompt.attachAndStartEditing(div);

    assert.strictEqual(div.getAttribute('role'), 'combobox');
    assert.strictEqual(div.getAttribute('aria-autocomplete'), 'both');
    assert.strictEqual(div.getAttribute('aria-haspopup'), 'listbox');
    assert.strictEqual(div.getAttribute('aria-expanded'), 'false');

    prompt.setText('hey');
    await prompt.complete();
    assert.strictEqual(div.getAttribute('aria-expanded'), 'true');
    assert.isTrue(div.hasAttribute('aria-controls'));

    prompt.clearAutocomplete();
    assert.strictEqual(div.getAttribute('aria-expanded'), 'false');

    prompt.detach();
    assert.isFalse(div.hasAttribute('role'));
    assert.isFalse(div.hasAttribute('aria-autocomplete'));
    assert.isFalse(div.hasAttribute('aria-haspopup'));
    assert.isFalse(div.hasAttribute('aria-expanded'));
  });

  it('maintains cursor position when refocused after tab switch', async () => {
    prompt.initialize(async () => []);
    const proxy = prompt.attachAndStartEditing(div);
    prompt.setText('filter-text');
    prompt.focus();

    const textNode = div.firstChild!;
    const selection = div.getComponentSelection()!;
    const selectionChanged =
        new Promise<Event>(resolve => div.ownerDocument.addEventListener('selectionchange', resolve, {once: true}));
    selection.setBaseAndExtent(textNode, 6, textNode, 6);
    await selectionChanged;

    const parent = proxy.parentElement!;
    proxy.remove();
    parent.appendChild(proxy);

    assert.isFalse(div.hasFocus());
    prompt.focus();

    assert.strictEqual(selection.rangeCount, 1);
    assert.strictEqual(selection.getRangeAt(0).startOffset, 6);
    assert.strictEqual(selection.getRangeAt(0).endOffset, 6);
  });

  it('maintains forward and backward selection when refocused after tab switch', async () => {
    prompt.initialize(async () => []);
    const proxy = prompt.attachAndStartEditing(div);
    prompt.setText('filter-text');
    prompt.focus();

    const textNode = div.firstChild!;
    const selection = div.getComponentSelection()!;
    const parent = proxy.parentElement!;

    let selectionChanged =
        new Promise<Event>(resolve => div.ownerDocument.addEventListener('selectionchange', resolve, {once: true}));
    selection.setBaseAndExtent(textNode, 2, textNode, 8);
    await selectionChanged;

    proxy.remove();
    parent.appendChild(proxy);
    assert.isFalse(div.hasFocus());
    prompt.focus();

    assert.strictEqual(selection.anchorOffset, 2);
    assert.strictEqual(selection.focusOffset, 8);
    assert.strictEqual(selection.getRangeAt(0).startOffset, 2);
    assert.strictEqual(selection.getRangeAt(0).endOffset, 8);

    selectionChanged =
        new Promise<Event>(resolve => div.ownerDocument.addEventListener('selectionchange', resolve, {once: true}));
    selection.setBaseAndExtent(textNode, 8, textNode, 2);
    await selectionChanged;

    proxy.remove();
    parent.appendChild(proxy);
    assert.isFalse(div.hasFocus());
    prompt.focus();

    assert.strictEqual(selection.anchorOffset, 8);
    assert.strictEqual(selection.focusOffset, 2);
    assert.strictEqual(selection.getRangeAt(0).startOffset, 2);
    assert.strictEqual(selection.getRangeAt(0).endOffset, 8);
  });

  it('places caret at offset 0 when cleared and refocused', () => {
    prompt.initialize(async () => []);
    const proxy = prompt.attachAndStartEditing(div);
    const selection = div.getComponentSelection()!;
    const parent = proxy.parentElement!;

    prompt.setText('filter-text');
    prompt.focus();
    prompt.setText('');

    proxy.remove();
    parent.appendChild(proxy);
    assert.isFalse(div.hasFocus());
    prompt.focus();

    assert.strictEqual(selection.getRangeAt(0).startOffset, 0);
    assert.strictEqual(selection.getRangeAt(0).endOffset, 0);
  });

  it('clears saved selection on detach and defaults to end of prompt', () => {
    prompt.initialize(async () => []);
    prompt.attachAndStartEditing(div);
    const selection = div.getComponentSelection()!;

    prompt.setText('new-text');
    prompt.setDOMSelection(3, 3);
    prompt.detach();
    prompt.attachAndStartEditing(div);
    div.blur();
    assert.isFalse(div.hasFocus());
    prompt.focus();

    assert.strictEqual(selection.getRangeAt(0).startOffset, 8);
    assert.strictEqual(selection.getRangeAt(0).endOffset, 8);
  });

  it('preserves full selection from selectAll when refocused', () => {
    prompt.initialize(async () => []);
    const proxy = prompt.attachAndStartEditing(div);
    const selection = div.getComponentSelection()!;
    const parent = proxy.parentElement!;

    prompt.setText('new-text');
    prompt.setDOMSelection(3, 3);
    prompt.selectAll();

    proxy.remove();
    parent.appendChild(proxy);
    assert.isFalse(div.hasFocus());
    prompt.focus();

    assert.strictEqual(selection.getRangeAt(0).startOffset, 0);
    assert.strictEqual(selection.getRangeAt(0).endOffset, 8);
  });
});

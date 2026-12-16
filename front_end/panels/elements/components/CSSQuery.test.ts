// Copyright 2021 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as SDK from '../../../core/sdk/sdk.js';
import {renderElementIntoDOM} from '../../../testing/DOMHelpers.js';
import * as Tooltips from '../../../ui/components/tooltips/tooltips.js';

import * as ElementsComponents from './components.js';

describe('CSSQuery', () => {
  it('renders a normal query correctly', () => {
    const component = new ElementsComponents.CSSQuery.CSSQuery();
    renderElementIntoDOM(component);
    component.data = {
      queryPrefix: '@container',
      queryText: '(min-width: 10px)',
      jslogContext: 'foo',
    };

    const queryElement = component.contentElement.querySelector<HTMLElement>('.query');
    assert.isNotNull(queryElement, 'query element should exist');

    assert.strictEqual(
        queryElement.innerText,
        '@container (min-width: 10px) {',
        'text content of query element should match query text',
    );
  });

  it('renders an editable named query correctly', () => {
    const component = new ElementsComponents.CSSQuery.CSSQuery();
    renderElementIntoDOM(component);

    const clickListener = sinon.spy();

    component.data = {
      queryPrefix: '@container',
      queryName: 'container-query-1',
      queryText: '(max-width: 10px)',
      onQueryTextClick: clickListener,
      jslogContext: 'foo',
    };

    const queryElement = component.contentElement.querySelector<HTMLElement>('.query');
    assert.isNotNull(queryElement, 'query element should exist');

    assert.strictEqual(
        queryElement.innerText,
        '@container container-query-1 (max-width: 10px) {',
        'text content of query element should match query text',
    );

    const queryText = queryElement.querySelector<HTMLElement>('.editable .query-text');
    assert.isNotNull(queryText, 'editable query text should exist');

    queryText.click();
    assert.strictEqual(clickListener.callCount, 1, 'query text click listener should be triggered by clicking');
  });

  it('renders a name-only container query correctly', () => {
    const component = new ElementsComponents.CSSQuery.CSSQuery();
    renderElementIntoDOM(component);
    component.data = {
      queryPrefix: '@container',
      queryName: '--bar',
      queryText: '',
      jslogContext: 'foo',
    };

    const queryElement = component.contentElement.querySelector<HTMLElement>('.query');
    assert.isNotNull(queryElement, 'query element should exist');

    assert.strictEqual(
        queryElement.innerText,
        '@container --bar {',
        'text content of query element should match query text',
    );
  });

  it('renders links in style queries correctly', () => {
    const component = new ElementsComponents.CSSQuery.CSSQuery();
    renderElementIntoDOM(component);

    const clickListener = sinon.spy();
    component.data = {
      queryPrefix: '@container',
      queryText: 'style(--foo: bar)',
      onLinkActivate: clickListener,
      jslogContext: 'foo',
    };

    const matchedStyles = sinon.createStubInstance(SDK.CSSMatchedStyles.CSSMatchedStyles);
    const style = sinon.createStubInstance(SDK.CSSStyleDeclaration.CSSStyleDeclaration);
    const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    const variableValue = {
      value: 'bar',
      declaration: new SDK.CSSMatchedStyles.CSSValueSource(sinon.createStubInstance(SDK.CSSProperty.CSSProperty)),
    };
    matchedStyles.computeCSSVariable.callsFake((_style, name) => name === '--foo' ? variableValue : null);

    component.parseStyleQueries(matchedStyles, style, node, new Tooltips.Tooltip.IdFactory());

    const swatch = component.contentElement.querySelector<HTMLElement>('.link-swatch');
    assert.exists(swatch);
    assert.strictEqual(swatch.innerText, '--foo');

    swatch.querySelector('button')?.click();
    sinon.assert.calledOnce(clickListener);
  });

  it('resolves style queries when styleQueryContext is set after data', () => {
    const component = new ElementsComponents.CSSQuery.CSSQuery();
    renderElementIntoDOM(component);

    const matchedStyles = sinon.createStubInstance(SDK.CSSMatchedStyles.CSSMatchedStyles);
    const style = sinon.createStubInstance(SDK.CSSStyleDeclaration.CSSStyleDeclaration);
    const containerNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    const declaration = new SDK.CSSMatchedStyles.CSSValueSource(sinon.createStubInstance(SDK.CSSProperty.CSSProperty));
    matchedStyles.computeCSSVariable.callsFake((_style, name) => name === '--foo' ? {value: 'bar', declaration} : null);

    component.data = {
      queryPrefix: '@container',
      queryText: 'style(--foo: bar)',
      onLinkActivate: () => {},
      jslogContext: 'foo',
    };
    const idFactory = new Tooltips.Tooltip.IdFactory();
    component.styleQueryContext = {
      matchedStyles,
      style,
      containerNode,
      tooltipPrefix: idFactory.subfactory('container', 0),
    };

    const swatch = component.contentElement.querySelector<HTMLElement>('.link-swatch');
    assert.exists(swatch);
    assert.strictEqual(swatch.innerText, '--foo');
    assert.exists(component.contentElement.querySelector('devtools-tooltip[id*="container"]'));
  });

  it('resolves style queries when styleQueryContext is set before data', () => {
    const component = new ElementsComponents.CSSQuery.CSSQuery();
    renderElementIntoDOM(component);

    const matchedStyles = sinon.createStubInstance(SDK.CSSMatchedStyles.CSSMatchedStyles);
    const style = sinon.createStubInstance(SDK.CSSStyleDeclaration.CSSStyleDeclaration);
    const containerNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    const declaration = new SDK.CSSMatchedStyles.CSSValueSource(sinon.createStubInstance(SDK.CSSProperty.CSSProperty));
    matchedStyles.computeCSSVariable.callsFake((_style, name) => name === '--foo' ? {value: 'bar', declaration} : null);

    component.styleQueryContext = {
      matchedStyles,
      style,
      containerNode,
      tooltipPrefix: new Tooltips.Tooltip.IdFactory(),
    };
    component.data = {
      queryPrefix: '@container',
      queryText: 'style(--foo: bar)',
      onLinkActivate: () => {},
      jslogContext: 'foo',
    };

    const swatch = component.contentElement.querySelector<HTMLElement>('.link-swatch');
    assert.exists(swatch);
    assert.strictEqual(swatch.innerText, '--foo');
  });

  it('resets parsed style query tokens when styleQueryContext is cleared', () => {
    const component = new ElementsComponents.CSSQuery.CSSQuery();
    renderElementIntoDOM(component);

    const matchedStyles = sinon.createStubInstance(SDK.CSSMatchedStyles.CSSMatchedStyles);
    const style = sinon.createStubInstance(SDK.CSSStyleDeclaration.CSSStyleDeclaration);
    const containerNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    const declaration = new SDK.CSSMatchedStyles.CSSValueSource(sinon.createStubInstance(SDK.CSSProperty.CSSProperty));
    matchedStyles.computeCSSVariable.callsFake((_style, name) => name === '--foo' ? {value: 'bar', declaration} : null);

    component.data = {
      queryPrefix: '@container',
      queryText: 'style(--foo: bar)',
      onLinkActivate: () => {},
      jslogContext: 'foo',
    };
    component.styleQueryContext = {
      matchedStyles,
      style,
      containerNode,
      tooltipPrefix: new Tooltips.Tooltip.IdFactory(),
    };
    assert.exists(component.contentElement.querySelector('.link-swatch'));

    component.styleQueryContext = undefined;
    assert.isNull(component.contentElement.querySelector('.link-swatch'));
    assert.strictEqual(
        component.contentElement.querySelector<HTMLElement>('.query')?.innerText,
        '@container style(--foo: bar) {',
    );
  });

  it('shows a closing brace when collapsed with a collapse icon', () => {
    const container = document.createElement('div');
    container.classList.add('collapsed');

    const component = new ElementsComponents.CSSQuery.CSSQuery();
    renderElementIntoDOM(component);
    component.element.classList.add('has-collapse-icon');
    component.data = {
      queryPrefix: '@media',
      queryText: '(min-width: 10px)',
      jslogContext: 'foo',
    };
    component.show(container);
    renderElementIntoDOM(container);

    const openBrace = component.contentElement.querySelector<HTMLElement>('.sidebar-pane-open-brace');
    assert.isNotNull(openBrace, 'open brace element should exist');

    assert.strictEqual(getComputedStyle(openBrace, '::after').content, '"}"');

    container.classList.remove('collapsed');
    assert.strictEqual(getComputedStyle(openBrace, '::after').content, 'none');

    container.classList.add('collapsed');
    component.element.classList.remove('has-collapse-icon');
    assert.strictEqual(getComputedStyle(openBrace, '::after').content, 'none');
  });
});

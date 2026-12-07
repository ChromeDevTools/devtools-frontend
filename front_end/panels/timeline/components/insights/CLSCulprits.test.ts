// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import {
  getCleanTextContentFromSingleElement,
  renderElementIntoDOM,
} from '../../../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../../testing/LocaleHelpers.js';
import {TraceLoader} from '../../../../testing/TraceLoader.js';

import * as Insights from './insights.js';

describe('CLSCulprits component', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  it('renders unsized image culprits', async function() {
    const traceData = await TraceLoader.traceEngine(this, 'unsized-images.json.gz');
    const firstNavInsights = traceData.insights?.values().next()?.value;
    assert.isOk(firstNavInsights);
    const clsModel = firstNavInsights.model.CLSCulprits;
    assert.isOk(clsModel);
    const component = new Insights.CLSCulprits.CLSCulprits();
    component.model = clsModel;
    component.insightSetKey = firstNavInsights.id;
    component.bounds = traceData.data.Meta.traceBounds;
    component.selected = true;

    renderElementIntoDOM(component);
    await component.updateComplete;
    assert.isOk(component.element.shadowRoot);

    const titleText = getCleanTextContentFromSingleElement(component.element.shadowRoot, '.insight-title');
    assert.strictEqual(titleText, 'Layout shift culprits');

    const worstClusterText = getCleanTextContentFromSingleElement(component.element.shadowRoot, '.worst-cluster');
    assert.strictEqual(worstClusterText, 'Worst cluster: Layout shift cluster @ 1.37 s');

    const culpritsList = component.element.shadowRoot.querySelector<HTMLElement>('.worst-culprits');
    assert.isOk(culpritsList);
    assert.strictEqual(
        culpritsList.deepInnerText(),
        'Unsized image element\ncuzillion.…wfQ%3D%3D\n' +
            'Unsized image element\ncuzillion.…wfQ%3D%3D');
  });
});

// Copyright 2021 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Root from '../../../core/root/root.js';
import * as Protocol from '../../../generated/protocol.js';
import {assertScreenshot, renderElementIntoDOM} from '../../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {setupRuntimeHooks} from '../../../testing/RuntimeHelpers.js';
import {createViewFunctionStub} from '../../../testing/ViewFunctionHelpers.js';
import * as UI from '../../../ui/legacy/legacy.js';

import * as ApplicationComponents from './components.js';

const body = {
  columnNumber: 8,
  id: 'PrefixedStorageInfo',
  lineNumber: 15,
  message: '\'window.webkitStorageInfo\' is deprecated. Please use \'navigator.webkitTemporaryStorage\' ' +
      'or \'navigator.webkitPersistentStorage\' instead.',
  sourceFile: 'https://example.com/script.js',
};
const reports = [{
  id: 'some_id' as Protocol.Network.ReportId,
  initiatorUrl: 'https://example.com/script.js',
  destination: 'main-endpoint',
  type: 'deprecation',
  timestamp: 1632747042.12696,
  depth: 1,
  completedAttempts: 0,
  body: JSON.stringify(body),
  status: Protocol.Network.ReportStatus.Queued,
}];

describe('ReportsGrid', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  setupRuntimeHooks();
  beforeEach(() => {
    Root.Runtime.experiments.register({
      name: Root.ExperimentNames.ExperimentName.PROTOCOL_MONITOR,
      title: 'Protocol Monitor',
      aboutFlag: 'devtools-protocol-monitor',
      isEnabled: true,
      requiresChromeRestart: false,
    });
  });

  describe('view', () => {
    let target!: HTMLElement;

    beforeEach(async () => {
      const widget = renderElementIntoDOM(new UI.Widget.Widget(), {includeCommonStyles: true});
      target = widget.element;
      target.style.display = 'flex';
      target.style.width = '780px';
      target.style.height = '400px';
    });

    it('looks fine with no reports', async () => {
      ApplicationComponents.ReportsGrid.DEFAULT_VIEW(
          {reports: [], protocolMonitorExperimentEnabled: true, onSelect: () => {}}, undefined, target);
      await assertScreenshot('application/reports_grid_empty.png');
    });

    it('looks fine with report', async () => {
      ApplicationComponents.ReportsGrid.DEFAULT_VIEW(
          {reports, protocolMonitorExperimentEnabled: true, onSelect: () => {}}, undefined, target);
      await assertScreenshot('application/reports_grid.png');
    });
  });

  it('calls selection-handler on selection', async () => {
    const selectedSpy = sinon.spy();
    const view = createViewFunctionStub(ApplicationComponents.ReportsGrid.ReportsGrid);
    const widget = new ApplicationComponents.ReportsGrid.ReportsGrid(undefined, view);
    widget.onReportSelected = selectedSpy;
    await view.nextInput;

    widget.reports = reports;
    widget.requestUpdate();
    const viewInput = await view.nextInput;

    viewInput.onSelect('some_id');
    sinon.assert.calledWith(selectedSpy, 'some_id');
  });
});

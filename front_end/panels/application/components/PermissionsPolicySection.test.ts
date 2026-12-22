// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../../core/common/common.js';
import * as SDK from '../../../core/sdk/sdk.js';
import * as Protocol from '../../../generated/protocol.js';
import {assertScreenshot, renderElementIntoDOM} from '../../../testing/DOMHelpers.js';
import {createTarget} from '../../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {createNetworkRequest} from '../../../testing/NetworkRequestHelpers.js';
import {getMainFrame} from '../../../testing/ResourceTreeHelpers.js';
import * as ReportView from '../../../ui/components/report_view/report_view.js';
import * as UI from '../../../ui/legacy/legacy.js';
import {html, render} from '../../../ui/lit/lit.js';

import * as ApplicationComponents from './components.js';

describe('PermissionsPolicySection', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();

  async function renderSection(
      policies: Protocol.Page.PermissionsPolicyFeatureState[],
      showDetails: boolean,
      width: number,
      height: number,
      ): Promise<void> {
    const report = new ReportView.ReportView.Report();
    renderElementIntoDOM(report, {includeCommonStyles: true, width, height});
    render(
        html`${UI.Widget.widget(ApplicationComponents.PermissionsPolicySection.PermissionsPolicySection, {
          policies,
          showDetails,
        })}`,
        report,
    );
    await UI.Widget.Widget.allUpdatesComplete;
  }

  it('renders collapsed disabled features summary', async () => {
    const target = createTarget();
    const frame = getMainFrame(target);

    await renderSection(
        [
          {feature: Protocol.Page.PermissionsPolicyFeature.Accelerometer, allowed: true},
          {feature: Protocol.Page.PermissionsPolicyFeature.Autoplay, allowed: true},
          {
            feature: Protocol.Page.PermissionsPolicyFeature.Camera,
            allowed: false,
            locator: {
              frameId: frame.id,
              blockReason: Protocol.Page.PermissionsPolicyBlockReason.Header,
            },
          },
          {
            feature: Protocol.Page.PermissionsPolicyFeature.Geolocation,
            allowed: false,
            locator: {
              frameId: frame.id,
              blockReason: Protocol.Page.PermissionsPolicyBlockReason.IframeAttribute,
            },
          },
        ],
        /* showDetails= */ false,
        640,
        200,
    );

    await assertScreenshot('application/permissions_policy_section_collapsed.png');
  });

  it('renders expanded disabled features rows', async () => {
    const target = createTarget();
    const frame = getMainFrame(target);
    const request = createNetworkRequest({url: frame.url, frameId: frame.id});
    const resource = new SDK.Resource.Resource(
        frame.resourceTreeModel(),
        request,
        frame.url,
        frame.url,
        frame.id,
        frame.loaderId,
        Common.ResourceType.resourceTypes.Document,
        'text/html',
        null,
        null,
    );
    frame.addResource(resource);
    sinon.stub(frame, 'getOwnerDOMNodeOrDocument').resolves(sinon.createStubInstance(SDK.DOMModel.DOMNode));

    await renderSection(
        [
          {feature: Protocol.Page.PermissionsPolicyFeature.Accelerometer, allowed: true},
          {feature: Protocol.Page.PermissionsPolicyFeature.Autoplay, allowed: true},
          {
            feature: Protocol.Page.PermissionsPolicyFeature.Camera,
            allowed: false,
            locator: {
              frameId: frame.id,
              blockReason: Protocol.Page.PermissionsPolicyBlockReason.Header,
            },
          },
          {
            feature: Protocol.Page.PermissionsPolicyFeature.Geolocation,
            allowed: false,
            locator: {
              frameId: frame.id,
              blockReason: Protocol.Page.PermissionsPolicyBlockReason.IframeAttribute,
            },
          },
          {
            feature: Protocol.Page.PermissionsPolicyFeature.Usb,
            allowed: false,
            locator: {
              frameId: frame.id,
              blockReason: Protocol.Page.PermissionsPolicyBlockReason.InFencedFrameTree,
            },
          },
        ],
        /* showDetails= */ true,
        640,
        360,
    );

    await assertScreenshot('application/permissions_policy_section_expanded.png');
  });
});

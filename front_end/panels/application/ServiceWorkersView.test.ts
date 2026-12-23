// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import {assertNoAxeViolations} from '../../testing/AxeHelpers.js';
import {assertScreenshot, doubleRaf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {createTarget} from '../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {beforeEachWithTeardown} from '../../testing/TestTeardown.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as Application from './application.js';

describe('ServiceWorkersView', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  let target: SDK.Target.Target;
  let view: Application.ServiceWorkersView.ServiceWorkersView;

  beforeEach(() => {
    Application.ServiceWorkersView.setThrottleDisabledForDebugging(true);
    const tabTarget = createTarget({type: SDK.Target.Type.TAB});
    createTarget({parentTarget: tabTarget, subtype: 'prerender'});
    target = createTarget({parentTarget: tabTarget});
    sinon.stub(SDK.TargetManager.TargetManager.instance(), 'primaryPageTarget').returns(target);
  });

  afterEach(() => {
    view.detach();
  });

  it('shows service worker registrations', async () => {
    view = new Application.ServiceWorkersView.ServiceWorkersView();
    renderElementIntoDOM(view, {includeCommonStyles: true});
    const serviceWorkersManager = target.model(SDK.ServiceWorkerManager.ServiceWorkerManager);
    assert.exists(serviceWorkersManager);
    const securityOriginManager = target.model(SDK.SecurityOriginManager.SecurityOriginManager);
    assert.exists(securityOriginManager);
    const ORIGIN = 'example.com';
    sinon.stub(securityOriginManager, 'securityOrigins').returns([ORIGIN]);
    const SCOPE_URL = 'SCOPE_URL';
    serviceWorkersManager.dispatchEventToListeners(SDK.ServiceWorkerManager.Events.REGISTRATION_UPDATED, {
      scopeURL: SCOPE_URL,
      securityOrigin: ORIGIN,
      versionsByMode: () => new Map(),
      fingerprint: () => {},
    } as SDK.ServiceWorkerManager.ServiceWorkerRegistration);

    await view.updateComplete;

    const sectionTitle = view.contentElement.querySelector('devtools-report-section-header');
    assert.exists(sectionTitle);
    assert.include(sectionTitle.textContent, SCOPE_URL);
    await assertScreenshot('application/service-workers-view-basic.png');
  });

  it('renders detailed service worker registration with versions, errors, and clients', async () => {
    const originalToLocaleString = Date.prototype.toLocaleString;
    sinon.stub(Date.prototype, 'toLocaleString').callsFake(function(this: Date) {
      return originalToLocaleString.call(this, 'en-US', {timeZone: 'UTC'});
    });
    let dateNow = 1700000000000;
    sinon.stub(Date, 'now').callsFake(() => {
      dateNow += 1000;
      return dateNow;
    });

    view = new Application.ServiceWorkersView.ServiceWorkersView();
    renderElementIntoDOM(view, {includeCommonStyles: true, width: '600px', height: '400px'});

    const serviceWorkersManager = target.model(SDK.ServiceWorkerManager.ServiceWorkerManager);
    assert.exists(serviceWorkersManager);
    const securityOriginManager = target.model(SDK.SecurityOriginManager.SecurityOriginManager);
    assert.exists(securityOriginManager);

    const ORIGIN = 'https://example.com';
    const SCOPE_URL = 'https://example.com/sw-scope/';
    sinon.stub(securityOriginManager, 'securityOrigins').returns([ORIGIN]);

    sinon.stub(target.targetAgent(), 'invoke_getTargetInfo').resolves({
      targetInfo: {
        targetId: 'client-1' as Protocol.Target.TargetID,
        type: 'page',
        title: 'Example Page',
        url: 'https://example.com/index.html',
        attached: true,
        canAccessOpener: false,
      },
      getError: () => undefined,
    });

    const registrationId = 'sw-detailed-1' as Protocol.ServiceWorker.RegistrationID;
    const registration = new SDK.ServiceWorkerManager.ServiceWorkerRegistration({
      registrationId,
      scopeURL: SCOPE_URL,
      isDeleted: false,
    });
    registration.errors = [
      {
        errorMessage: 'Failed to fetch',
        registrationId,
        versionId: '1',
        sourceURL: 'https://example.com/sw.js',
        lineNumber: 1,
        columnNumber: 1,
      },
    ];
    registration.updateVersion({
      registrationId,
      versionId: '1',
      scriptURL: 'https://example.com/sw.js',
      scriptResponseTime: 1700000000,
      status: Protocol.ServiceWorker.ServiceWorkerVersionStatus.Activated,
      runningStatus: Protocol.ServiceWorker.ServiceWorkerVersionRunningStatus.Running,
      controlledClients: ['client-1' as Protocol.Target.TargetID],
      routerRules: JSON.stringify([{condition: {urlPattern: '/api/*'}, source: ['network'], id: 1}]),
    });
    registration.updateVersion({
      registrationId,
      versionId: '2',
      scriptURL: 'https://example.com/sw.js',
      scriptResponseTime: 1700000100,
      status: Protocol.ServiceWorker.ServiceWorkerVersionStatus.Installed,
      runningStatus: Protocol.ServiceWorker.ServiceWorkerVersionRunningStatus.Stopped,
    });
    registration.updateVersion({
      registrationId,
      versionId: '3',
      scriptURL: 'https://example.com/sw.js',
      scriptResponseTime: 1700000200,
      status: Protocol.ServiceWorker.ServiceWorkerVersionStatus.Installing,
      runningStatus: Protocol.ServiceWorker.ServiceWorkerVersionRunningStatus.Running,
    });

    serviceWorkersManager.dispatchEventToListeners(SDK.ServiceWorkerManager.Events.REGISTRATION_UPDATED, registration);

    await view.updateComplete;
    await UI.Widget.Widget.allUpdatesComplete;
    await doubleRaf();

    await assertScreenshot('application/service-workers-view-detailed.png');
  });

  describe('router info', () => {
    const registrationId = 'fake-sw-id' as Protocol.ServiceWorker.RegistrationID;
    const origin = 'https://example.com';
    const routerRules = [
      {
        condition: {urlPattern: '/foo/bar'},
        source: ['network'],
        id: 1,
      },
      {
        condition: {urlPattern: '/baz'},
        source: ['fetch-event'],
        id: 2,
      },
    ];
    let serviceWorkersManager: SDK.ServiceWorkerManager.ServiceWorkerManager|null;

    const hasRouterField = () => {
      return Array.from(view.contentElement.querySelectorAll('.report-field')).some(field => {
        return field.querySelector('.report-field-name')?.textContent === 'Routers';
      });
    };

    beforeEach(() => {

      view = new Application.ServiceWorkersView.ServiceWorkersView();
      renderElementIntoDOM(view);

      serviceWorkersManager = target.model(SDK.ServiceWorkerManager.ServiceWorkerManager);
      assert.exists(serviceWorkersManager);

      const securityOriginManager = target.model(SDK.SecurityOriginManager.SecurityOriginManager);
      assert.exists(securityOriginManager);
      sinon.stub(securityOriginManager, 'securityOrigins').returns([origin]);
    });

    it('shows the router field if active version has at least one router rule', async () => {
      const payload:
          Protocol.ServiceWorker.ServiceWorkerRegistration = {registrationId, scopeURL: origin, isDeleted: false};
      const registration: SDK.ServiceWorkerManager.ServiceWorkerRegistration =
          new SDK.ServiceWorkerManager.ServiceWorkerRegistration(payload);

      const versionId = 1;
      const versionPayload: Protocol.ServiceWorker.ServiceWorkerVersion = {
        registrationId,
        versionId: versionId.toString(),
        scriptURL: '',
        status: Protocol.ServiceWorker.ServiceWorkerVersionStatus.Activated,
        runningStatus: Protocol.ServiceWorker.ServiceWorkerVersionRunningStatus.Running,
        routerRules: JSON.stringify(routerRules),
      };
      registration.updateVersion(versionPayload);
      serviceWorkersManager?.dispatchEventToListeners(
          SDK.ServiceWorkerManager.Events.REGISTRATION_UPDATED, registration);
      await view.updateComplete;
      assert.isTrue(hasRouterField());
    });

    it('shows the router field if active version has at least one typed router rule', async () => {
      const payload:
          Protocol.ServiceWorker.ServiceWorkerRegistration = {registrationId, scopeURL: origin, isDeleted: false};
      const registration: SDK.ServiceWorkerManager.ServiceWorkerRegistration =
          new SDK.ServiceWorkerManager.ServiceWorkerRegistration(payload);

      const versionId = 1;
      const versionPayload: Protocol.ServiceWorker.ServiceWorkerVersion = {
        registrationId,
        versionId: versionId.toString(),
        scriptURL: '',
        status: Protocol.ServiceWorker.ServiceWorkerVersionStatus.Activated,
        runningStatus: Protocol.ServiceWorker.ServiceWorkerVersionRunningStatus.Running,
        typedRouterRules: [
          {
            condition: {urlPattern: '/foo/bar'},
            source: {type: Protocol.ServiceWorker.ServiceWorkerRouterSourceType.Network},
            id: 1,
          },
        ],
      };
      registration.updateVersion(versionPayload);
      serviceWorkersManager?.dispatchEventToListeners(SDK.ServiceWorkerManager.Events.REGISTRATION_UPDATED,
                                                      registration);
      await view.updateComplete;
      assert.isTrue(hasRouterField());
    });

    it('does not show the router field if active version does not have router rules', async () => {
      const payload:
          Protocol.ServiceWorker.ServiceWorkerRegistration = {registrationId, scopeURL: origin, isDeleted: false};
      const registration: SDK.ServiceWorkerManager.ServiceWorkerRegistration =
          new SDK.ServiceWorkerManager.ServiceWorkerRegistration(payload);

      let versionId = 1;
      const versionPayload: Protocol.ServiceWorker.ServiceWorkerVersion = {
        registrationId,
        versionId: versionId.toString(),
        scriptURL: '',
        status: Protocol.ServiceWorker.ServiceWorkerVersionStatus.Activated,
        runningStatus: Protocol.ServiceWorker.ServiceWorkerVersionRunningStatus.Running,
      };
      registration.updateVersion(versionPayload);
      serviceWorkersManager?.dispatchEventToListeners(
          SDK.ServiceWorkerManager.Events.REGISTRATION_UPDATED, registration);
      await view.updateComplete;
      assert.isFalse(hasRouterField());

      // Update the version with the empty router rules.
      versionId++;
      registration.updateVersion(Object.assign({}, versionPayload, {
        versionId: versionId.toString(),
        routerRules: JSON.stringify([]),
      }));
      registration.updateVersion(versionPayload);
      serviceWorkersManager?.dispatchEventToListeners(
          SDK.ServiceWorkerManager.Events.REGISTRATION_UPDATED, registration);
      await view.updateComplete;
      assert.isFalse(hasRouterField());
    });

    it('does not show the router field if there is no active version', async () => {
      const payload:
          Protocol.ServiceWorker.ServiceWorkerRegistration = {registrationId, scopeURL: origin, isDeleted: false};
      const registration: SDK.ServiceWorkerManager.ServiceWorkerRegistration =
          new SDK.ServiceWorkerManager.ServiceWorkerRegistration(payload);

      let versionId = 0;
      const versionPayload: Protocol.ServiceWorker.ServiceWorkerVersion = {
        registrationId,
        versionId: versionId.toString(),
        scriptURL: '',
        status: Protocol.ServiceWorker.ServiceWorkerVersionStatus.New,
        runningStatus: Protocol.ServiceWorker.ServiceWorkerVersionRunningStatus.Starting,
        routerRules: JSON.stringify(routerRules),
      };

      const updateAndDispatchEvent = async (status: Protocol.ServiceWorker.ServiceWorkerVersionStatus) => {
        versionId++;
        registration.updateVersion(Object.assign({}, versionPayload, {versionId: versionId.toString(), status}));
        serviceWorkersManager?.dispatchEventToListeners(
            SDK.ServiceWorkerManager.Events.REGISTRATION_UPDATED, registration);
        await view.updateComplete;
      };

      await updateAndDispatchEvent(Protocol.ServiceWorker.ServiceWorkerVersionStatus.New);
      assert.isFalse(hasRouterField());

      await updateAndDispatchEvent(Protocol.ServiceWorker.ServiceWorkerVersionStatus.Redundant);
      assert.isFalse(hasRouterField());

      await updateAndDispatchEvent(Protocol.ServiceWorker.ServiceWorkerVersionStatus.Installing);
      assert.isFalse(hasRouterField());

      await updateAndDispatchEvent(Protocol.ServiceWorker.ServiceWorkerVersionStatus.Installed);
      assert.isFalse(hasRouterField());

      await updateAndDispatchEvent(Protocol.ServiceWorker.ServiceWorkerVersionStatus.Activating);
      assert.isTrue(hasRouterField());

      await updateAndDispatchEvent(Protocol.ServiceWorker.ServiceWorkerVersionStatus.Activated);
      assert.isTrue(hasRouterField());
    });
  });

  it('shows active worker when registration has both active and redundant workers', async () => {
    Application.ServiceWorkersView.setThrottleDisabledForDebugging(true);
    view = new Application.ServiceWorkersView.ServiceWorkersView();
    renderElementIntoDOM(view);
    const serviceWorkersManager = target.model(SDK.ServiceWorkerManager.ServiceWorkerManager);
    assert.exists(serviceWorkersManager);
    const securityOriginManager = target.model(SDK.SecurityOriginManager.SecurityOriginManager);
    assert.exists(securityOriginManager);

    const SCOPE = 'https://example.com/scope/';
    const registration = new SDK.ServiceWorkerManager.ServiceWorkerRegistration({
      registrationId: 'sw-1' as Protocol.ServiceWorker.RegistrationID,
      scopeURL: SCOPE,
      isDeleted: false,
    });

    sinon.stub(securityOriginManager, 'securityOrigins').returns([registration.securityOrigin]);

    // Add redundant version
    registration.updateVersion({
      registrationId: 'sw-1' as Protocol.ServiceWorker.RegistrationID,
      versionId: '1',
      scriptURL: 'https://example.com/sw.js',
      status: Protocol.ServiceWorker.ServiceWorkerVersionStatus.Redundant,
      runningStatus: Protocol.ServiceWorker.ServiceWorkerVersionRunningStatus.Stopped,
    });

    // Add active version
    registration.updateVersion({
      registrationId: 'sw-1' as Protocol.ServiceWorker.RegistrationID,
      versionId: '2',
      scriptURL: 'https://example.com/sw.js',
      status: Protocol.ServiceWorker.ServiceWorkerVersionStatus.Activated,
      runningStatus: Protocol.ServiceWorker.ServiceWorkerVersionRunningStatus.Running,
    });

    serviceWorkersManager.dispatchEventToListeners(SDK.ServiceWorkerManager.Events.REGISTRATION_UPDATED, registration);
    await view.updateComplete;

    const content = view.contentElement.textContent;
    assert.include(content, SCOPE);
    assert.include(content, '#2 activated');
    assert.notInclude(content, '#1 is redundant');
  });

  it('handles multiple service worker registrations and updates', async () => {
    Application.ServiceWorkersView.setThrottleDisabledForDebugging(true);
    view = new Application.ServiceWorkersView.ServiceWorkersView();
    renderElementIntoDOM(view);
    const serviceWorkersManager = target.model(SDK.ServiceWorkerManager.ServiceWorkerManager);
    assert.exists(serviceWorkersManager);
    const securityOriginManager = target.model(SDK.SecurityOriginManager.SecurityOriginManager);
    assert.exists(securityOriginManager);

    const SCOPE_1 = 'https://example.com/scope1/';
    const SCOPE_2 = 'https://example.com/scope2/';

    // Dispatch registration 1
    const registration1 = new SDK.ServiceWorkerManager.ServiceWorkerRegistration({
      registrationId: 'sw-1' as Protocol.ServiceWorker.RegistrationID,
      scopeURL: SCOPE_1,
      isDeleted: false,
    });

    sinon.stub(securityOriginManager, 'securityOrigins').returns([registration1.securityOrigin]);
    registration1.updateVersion({
      registrationId: 'sw-1' as Protocol.ServiceWorker.RegistrationID,
      versionId: '101',
      scriptURL: 'https://example.com/sw1.js',
      status: Protocol.ServiceWorker.ServiceWorkerVersionStatus.Activated,
      runningStatus: Protocol.ServiceWorker.ServiceWorkerVersionRunningStatus.Running,
    });
    serviceWorkersManager.dispatchEventToListeners(SDK.ServiceWorkerManager.Events.REGISTRATION_UPDATED, registration1);
    await view.updateComplete;

    // Dispatch registration 2
    const registration2 = new SDK.ServiceWorkerManager.ServiceWorkerRegistration({
      registrationId: 'sw-2' as Protocol.ServiceWorker.RegistrationID,
      scopeURL: SCOPE_2,
      isDeleted: false,
    });
    registration2.updateVersion({
      registrationId: 'sw-2' as Protocol.ServiceWorker.RegistrationID,
      versionId: '201',
      scriptURL: 'https://example.com/sw2.js',
      status: Protocol.ServiceWorker.ServiceWorkerVersionStatus.Activated,
      runningStatus: Protocol.ServiceWorker.ServiceWorkerVersionRunningStatus.Running,
    });
    serviceWorkersManager.dispatchEventToListeners(SDK.ServiceWorkerManager.Events.REGISTRATION_UPDATED, registration2);
    await view.updateComplete;
    let content = view.contentElement.textContent;
    assert.include(content, SCOPE_1);
    assert.include(content, '#101 activated');
    assert.include(content, SCOPE_2);
    assert.include(content, '#201 activated');

    // Make registration 1 redundant and deleted
    registration1.update({
      registrationId: 'sw-1' as Protocol.ServiceWorker.RegistrationID,
      scopeURL: SCOPE_1,
      isDeleted: true,
    });
    registration1.updateVersion({
      registrationId: 'sw-1' as Protocol.ServiceWorker.RegistrationID,
      versionId: '101',
      scriptURL: 'https://example.com/sw1.js',
      status: Protocol.ServiceWorker.ServiceWorkerVersionStatus.Redundant,
      runningStatus: Protocol.ServiceWorker.ServiceWorkerVersionRunningStatus.Stopped,
    });
    serviceWorkersManager.dispatchEventToListeners(SDK.ServiceWorkerManager.Events.REGISTRATION_UPDATED, registration1);
    await view.updateComplete;

    content = view.contentElement.textContent;
    assert.include(content, `${SCOPE_1} - deleted`);
    assert.include(content, '#101 is redundant');
    assert.include(content, SCOPE_2);
    assert.include(content, '#201 activated');

    // Delete registration 1
    serviceWorkersManager.dispatchEventToListeners(SDK.ServiceWorkerManager.Events.REGISTRATION_DELETED, registration1);
    await view.updateComplete;
    content = view.contentElement.textContent;
    assert.notInclude(content, SCOPE_1);
    assert.include(content, SCOPE_2);
  });
});

describe('ServiceWorkersView view', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();

  async function renderToolbarView(initialBypass = false): Promise<{
    setting: Common.Settings.Setting<boolean>,
    checkbox: UI.UIUtils.CheckboxLabel,
  }> {
    const setting = Common.Settings.Settings.instance().createSetting('bypass-service-worker', false);
    if (initialBypass) {
      setting.set(true);
    }
    const container = renderElementIntoDOM(document.createElement('div'));
    Application.ServiceWorkersView.DEFAULT_VIEW({
      canManageServiceWorkers: true,
      sections: [],
    },
                                                undefined, container);
    await UI.Widget.Widget.allUpdatesComplete;
    const checkboxes = Array.from(container.querySelectorAll<UI.UIUtils.CheckboxLabel>('devtools-checkbox'));
    const checkbox = checkboxes.find(element => element.textContent?.trim() === 'Bypass for network');
    assert.instanceOf(checkbox, UI.UIUtils.CheckboxLabel);
    return {setting, checkbox};
  }

  it('reflects the bypass-service-worker setting on the "Bypass for network" checkbox', async () => {
    const {setting, checkbox} = await renderToolbarView(true);
    assert.isTrue(checkbox.checked);

    setting.set(false);
    assert.isFalse(checkbox.checked);

    setting.set(true);
    assert.isTrue(checkbox.checked);
  });

  it('updates the bypass-service-worker setting when toggling the "Bypass for network" checkbox', async () => {
    const {setting, checkbox} = await renderToolbarView();
    assert.isFalse(checkbox.checked);
    assert.isFalse(setting.get());

    checkbox.click();
    assert.isTrue(checkbox.checked);
    assert.isTrue(setting.get());

    checkbox.click();
    assert.isFalse(checkbox.checked);
    assert.isFalse(setting.get());
  });
});

describe('ServiceWorkersView accessibility', () => {
  setupLocaleHooks();
  setupRuntimeHooks();
  const env = setupGlobalTestUniverseHooks();

  const ORIGIN = 'http://127.0.0.1:8000';
  const SCRIPT_URL = `${ORIGIN}/devtools/service-workers/resources/service-worker-empty.js`;
  const SCOPE_1 = `${ORIGIN}/devtools/service-workers/resources/scope1/`;
  const SCOPE_2 = `${ORIGIN}/devtools/service-workers/resources/scope2/`;

  let connection: MockCDPConnection;
  let target: SDK.Target.Target;
  let view: Application.ServiceWorkersView.ServiceWorkersView|null = null;

  beforeEachWithTeardown(
      () => {
        Application.ServiceWorkersView.setThrottleDisabledForDebugging(true);
        connection = new MockCDPConnection([
          ['ServiceWorker.enable', () => ({result: {}})],
          ['ServiceWorker.setForceUpdateOnPageLoad', () => ({result: {}})],
        ]);
        target = env.universe.createTarget({
          id: 'frame-target' as Protocol.Target.TargetID,
          url: `${ORIGIN}/devtools/resources/inspected-page.html`,
          connection,
        });
      },
      () => {
        view?.detach();
        view = null;
        Application.ServiceWorkersView.setThrottleDisabledForDebugging(false);
      });

  function dispatchRegistration(
      registrationId: Protocol.ServiceWorker.RegistrationID,
      scopeURL: string,
      ): void {
    connection.dispatchEvent(
        'ServiceWorker.workerRegistrationUpdated',
        {registrations: [{registrationId, scopeURL, isDeleted: false}]},
        target.sessionId,
    );
  }

  function dispatchVersion(
      registrationId: Protocol.ServiceWorker.RegistrationID,
      versionId: string,
      status: Protocol.ServiceWorker.ServiceWorkerVersionStatus,
      scriptResponseTime: number,
      runningStatus = Protocol.ServiceWorker.ServiceWorkerVersionRunningStatus.Running,
      ): void {
    connection.dispatchEvent(
        'ServiceWorker.workerVersionUpdated',
        {
          versions: [{
            registrationId,
            versionId,
            scriptURL: SCRIPT_URL,
            scriptLastModified: scriptResponseTime ? scriptResponseTime - 10 : 0,
            scriptResponseTime,
            runningStatus,
            status,
            controlledClients: [],
          }],
        },
        target.sessionId,
    );
  }

  it('has no accessibility violations when displaying multiple service worker registrations', async () => {
    const serviceWorkersManager = target.model(SDK.ServiceWorkerManager.ServiceWorkerManager);
    assert.exists(serviceWorkersManager);
    const securityOriginManager = target.model(SDK.SecurityOriginManager.SecurityOriginManager);
    assert.exists(securityOriginManager);
    securityOriginManager.updateSecurityOrigins(new Set([ORIGIN]));

    view = new Application.ServiceWorkersView.ServiceWorkersView();
    renderElementIntoDOM(view, {includeCommonStyles: true, width: 800, height: 600});
    await UI.Widget.Widget.allUpdatesComplete;

    const reg1Id = 'reg-1' as Protocol.ServiceWorker.RegistrationID;
    const reg2Id = 'reg-2' as Protocol.ServiceWorker.RegistrationID;

    dispatchRegistration(reg1Id, SCOPE_1);
    dispatchVersion(reg1Id, '1', Protocol.ServiceWorker.ServiceWorkerVersionStatus.New, 0,
                    Protocol.ServiceWorker.ServiceWorkerVersionRunningStatus.Stopped);
    dispatchVersion(reg1Id, '1', Protocol.ServiceWorker.ServiceWorkerVersionStatus.Installing, 1700000000);
    dispatchVersion(reg1Id, '1', Protocol.ServiceWorker.ServiceWorkerVersionStatus.Installed, 1700000000);
    dispatchVersion(reg1Id, '1', Protocol.ServiceWorker.ServiceWorkerVersionStatus.Activating, 1700000000);
    dispatchVersion(reg1Id, '1', Protocol.ServiceWorker.ServiceWorkerVersionStatus.Activated, 1700000000);
    await UI.Widget.Widget.allUpdatesComplete;

    dispatchRegistration(reg2Id, SCOPE_2);
    dispatchVersion(reg2Id, '2', Protocol.ServiceWorker.ServiceWorkerVersionStatus.New, 0,
                    Protocol.ServiceWorker.ServiceWorkerVersionRunningStatus.Stopped);
    await UI.Widget.Widget.allUpdatesComplete;

    dispatchVersion(reg2Id, '2', Protocol.ServiceWorker.ServiceWorkerVersionStatus.Installing, 1700000100);
    await UI.Widget.Widget.allUpdatesComplete;

    dispatchVersion(reg2Id, '2', Protocol.ServiceWorker.ServiceWorkerVersionStatus.Installed, 1700000100);
    dispatchVersion(reg2Id, '2', Protocol.ServiceWorker.ServiceWorkerVersionStatus.Activating, 1700000100);
    dispatchVersion(reg2Id, '2', Protocol.ServiceWorker.ServiceWorkerVersionStatus.Activated, 1700000100);
    await UI.Widget.Widget.allUpdatesComplete;
    await doubleRaf();

    assert.isTrue(view.isShowing());
    const viewRect = view.element.getBoundingClientRect();
    assert.isAbove(viewRect.width, 0);
    assert.isAbove(viewRect.height, 0);
    assert.isTrue(view.contentElement.classList.contains('service-worker-has-current'));
    assert.isFalse(view.contentElement.classList.contains('service-worker-list-empty'));

    const thisOrigin = view.contentElement.querySelector('.service-workers-this-origin');
    assert.instanceOf(thisOrigin, HTMLElement);
    const toolbar = thisOrigin.querySelector('.service-worker-toolbar');
    assert.instanceOf(toolbar, HTMLElement);
    assert.deepEqual(
        Array.from(toolbar.querySelectorAll<UI.UIUtils.CheckboxLabel>('devtools-checkbox'),
                   el => (el.textContent?.trim() || el.getLabelText()?.trim())),
        ['Offline', 'Update on reload', 'Bypass for network'],
    );

    const headers = Array.from(thisOrigin.querySelectorAll('devtools-report-section-header'));
    assert.lengthOf(headers, 2);
    assert.strictEqual(headers[0].getAttribute('aria-label'), `Service Worker for ${SCOPE_2}`);
    assert.strictEqual(headers[1].getAttribute('aria-label'), `Service Worker for ${SCOPE_1}`);
    for (const [index, expectedScope] of [[0, SCOPE_2], [1, SCOPE_1]] as const) {
      const header = headers[index];
      assert.include(header.textContent, expectedScope);
      const headerRect = header.getBoundingClientRect();
      assert.isAbove(headerRect.width, 0);
      assert.isAbove(headerRect.height, 0);
      assert.deepEqual(
          Array.from(header.querySelectorAll('devtools-button'), button => button.textContent?.trim()),
          ['Network requests', 'Update', 'Unregister'],
      );
    }

    const sections = Array.from(thisOrigin.querySelectorAll('.service-worker-section'));
    assert.lengthOf(sections, 2);
    for (const [index, expectedVersion] of [[0, '2'], [1, '1']] as const) {
      const section = sections[index];
      assert.include(section.textContent, 'service-worker-empty.js');
      assert.include(section.textContent, `#${expectedVersion} activated and is running`);
      assert.strictEqual(
          section.querySelector('.service-worker-version devtools-button')?.textContent?.trim(),
          'Stop',
      );
      const pushInput = section.querySelector('input[aria-label="Push"]');
      assert.instanceOf(pushInput, HTMLInputElement);
      assert.strictEqual(pushInput.value, 'Test push message from DevTools');
      const syncInput = section.querySelector('input[aria-label="Sync"]');
      assert.instanceOf(syncInput, HTMLInputElement);
      assert.strictEqual(syncInput.value, 'test-tag-from-devtools');
      const periodicSyncInput = section.querySelector('input[aria-label="Periodic sync"]');
      assert.instanceOf(periodicSyncInput, HTMLInputElement);
      assert.strictEqual(periodicSyncInput.value, 'test-tag-from-devtools');

      const timingTable = section.querySelector('table.service-worker-update-timing-table');
      assert.instanceOf(timingTable, HTMLTableElement);
      assert.isAbove(timingTable.getBoundingClientRect().height, 0);
      const timingRows = timingTable.querySelectorAll('.service-worker-update-timeline');
      assert.lengthOf(timingRows, 3);
    }

    const otherOrigin = view.contentElement.querySelector('.service-workers-other-origin');
    assert.instanceOf(otherOrigin, HTMLElement);
    assert.include(otherOrigin.textContent, 'Service Workers from other origins');
    assert.include(otherOrigin.textContent, 'See all registrations');

    await assertNoAxeViolations(view.contentElement);
  });
});

// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import type * as puppeteer from 'puppeteer-core';

import {describe, it, setup} from '../conductor/mocha-interface.js';
import {CONSOLE_MESSAGES_SELECTOR, navigateToConsoleTab} from '../helpers/console-helpers.js';
import {navigateToCssOverviewTab, startCaptureCSSOverview} from '../helpers/css-overview-helpers.js';
import {
  editCSSProperty,
  focusElementsTree,
  getStyleRule,
  navigateToSidePane,
  waitForContentOfSelectedElementsNode,
  waitForElementsStyleSection,
} from '../helpers/elements-helpers.js';
import {navigateToNetworkTab, openNetworkTab} from '../helpers/network-helpers.js';
import {navigateToPerformanceTab} from '../helpers/performance-helpers.js';
import {openCommandMenu} from '../helpers/quick_open-helpers.js';
import {openPanelViaMoreTools, openSettingsTab} from '../helpers/settings-helpers.js';
import {waitForSourcesPanel} from '../helpers/sources-helpers.js';
import type {DevToolsPage} from '../shared/DevToolsPage.js';
import type {InspectedPage} from '../shared/InspectedPage.js';

interface UserMetrics {
  // eslint-disable-next-line @typescript-eslint/naming-convention
  Action: Record<string, number>;
}

interface EnumHistogramEvent {
  actionName: string;
  actionCode: number;
}

interface EnumHistogramEventWithOptionalCode {
  actionName: string;
  actionCode?: number;
}

interface PerformanceHistogramEvent {
  histogramName: string;
  duration: number;
}

declare global {
  interface Window {
    /* eslint-disable @typescript-eslint/naming-convention */
    Host: {
      UserMetrics: UserMetrics,
      userMetrics: {
        actionTaken(name: number): void,
      },
    };
  }
  /* eslint-enable @typescript-eslint/naming-convention */
}

async function setupInspectorFrontendHostStub(devToolsPage: DevToolsPage) {
  const evaluate = async () => {
    // @ts-expect-error
    const Host = await import('./core/host/host.js');
    const stub = new Host.InspectorFrontendHost.InspectorFrontendHostStub();
    // globalThis.InspectorFrontendHost = stub;
    for (const prop of ['recordedCountHistograms', 'recordedEnumeratedHistograms', 'recordedPerformanceHistograms']) {
      // @ts-expect-error
      globalThis.InspectorFrontendHost[prop] = stub[prop];
    }
    for (const method
             of ['recordCountHistogram', 'recordEnumeratedHistogram', 'recordPerformanceHistogram',
                 'recordPerformanceHistogramMedium']) {
      // @ts-expect-error
      globalThis.InspectorFrontendHost[method] = stub[method];
    }

    // @ts-expect-error
    globalThis.DevToolsMetrics = {
      Action: {
        WindowDocked: 1,
        WindowUndocked: 2,
        CustomPropertyLinkClicked: 47,
        CustomPropertyEdited: 48,
        StyleRuleEdited: 14,
        StyleSheetInitiatorLinkClicked: 80,
        CaptureCssOverviewClicked: 41,
        MAX_VALUE: 1000,
      },
      PanelCodes: {
        elements: 1,
        sources: 4,
        network: 3,
        timeline: 5,
        'console-view': 10,
        animations: 11,
        'settings-preferences': 29,
        'settings-experiments': 31,
        'settings-keybinds': 38,
        'issues-pane': 37,
        cssoverview: 39,
        MAX_VALUE: 1000,
      },
      KeyboardShortcutAction: {
        OtherShortcut: 0,
        'quick-open.show-command-menu': 1,
        'main.toggle-drawer': 17,
        'settings.show': 22,
        'debugger.toggle-breakpoints-active': 35,
        'main.toggle-drawer-orientation': 119,
        MAX_VALUE: 1000,
      },
      DeveloperResourceLoaded: {
        LOAD_THROUGH_PAGE_VIA_TARGET: 0,
        MAX_VALUE: 1000,
      },
      IssueCreated: {
        'ElementAccessibilityIssue::InteractiveContentSummaryDescendant': 113,
        'SharedArrayBufferIssue::CreationIssue': 37,
        DeprecationIssue: 60,
        'SharedArrayBufferIssue::TransferIssue': 36,
        'ContentSecurityPolicyIssue::kInlineViolation': 1,
        'QuirksModeIssue::QuirksMode': 58,
        'QuirksModeIssue::LimitedQuirksMode': 59,
        'ClientHintIssue::MetaTagAllowListInvalidOrigin': 61,
        'ClientHintIssue::MetaTagModifiedHTML': 62,
        'ElementAccessibilityIssue::DisallowedSelectChild': 86,
        'ElementAccessibilityIssue::DisallowedOptGroupChild': 87,
        'ElementAccessibilityIssue::NonPhrasingContentOptionChild': 88,
        'ElementAccessibilityIssue::InteractiveContentOptionChild': 89,
        'ElementAccessibilityIssue::InteractiveContentLegendChild': 90,
        'ElementAccessibilityIssue::AnchorMenuDescendant': 119,
        'ElementAccessibilityIssue::InteractiveContentMenuDescendant': 120,
        'ElementAccessibilityIssue::TextMenuDescendant': 121,
        MAX_VALUE: 1000,
      },
      DevtoolsExperiments: {
        'protocol-monitor': 13,
        MAX_VALUE: 1000,
      },
      Language: {
        'en-US': 17,
        MAX_VALUE: 1000,
      },
      SyncSetting: {
        CHROME_SYNC_DISABLED: 1,
        MAX_VALUE: 1000,
      },
      KeybindSetSettings: {
        vsCode: 1,
        MAX_VALUE: 1000,
      },
      IssueOpener: {
        HAMBURGER_MENU: 3,
        COMMAND_MENU: 5,
        MAX_VALUE: 1000,
      },
      IssueExpanded: {
        ContentSecurityPolicy: 4,
        MAX_VALUE: 1000,
      },
      IssueResourceOpened: {
        ContentSecurityPolicyElement: 7,
        MAX_VALUE: 1000,
      },
    };
  };

  await devToolsPage.evaluate(evaluate);
  await devToolsPage.evaluateOnNewDocument(evaluate);
  await devToolsPage.reload();
}

async function retrieveRecordedHistogramEvents(devToolsPage: DevToolsPage): Promise<EnumHistogramEvent[]> {
  // @ts-expect-error
  return await devToolsPage.page.evaluate(() => window.InspectorFrontendHost.recordedEnumeratedHistograms);
}

async function retrieveRecordedPerformanceHistogramEvents(devToolsPage: DevToolsPage):
    Promise<PerformanceHistogramEvent[]> {
  // The reporting happens in a raf
  await devToolsPage.drainTaskQueue();
  // @ts-expect-error
  return await devToolsPage.page.evaluate(() => window.InspectorFrontendHost.recordedPerformanceHistograms);
}

async function assertHistogramEventsInclude(expected: EnumHistogramEvent[], devToolsPage: DevToolsPage) {
  await devToolsPage.waitForFunction(async () => {
    const events = await retrieveRecordedHistogramEvents(devToolsPage);
    try {
      assert.includeDeepMembers(events, expected);
      return true;
    } catch {
      return false;
    }
  });
}

async function assertHistogramPerformanceEventsInclude(expected: string[], devToolsPage: DevToolsPage) {
  await devToolsPage.waitForFunction(async () => {
    const events = await retrieveRecordedPerformanceHistogramEvents(devToolsPage);
    try {
      for (const expect of expected) {
        assert.include(events.map(e => e.histogramName), expect);
      }
      return true;
    } catch {
      return false;
    }
  });
}

async function waitForHistogramEvent(
    expected: EnumHistogramEventWithOptionalCode, expectedCount = 1, devToolsPage: DevToolsPage) {
  await devToolsPage.waitForFunction(async () => {
    const events = await retrieveRecordedHistogramEvents(devToolsPage);
    const matchedEvents = events.filter(
        e => e.actionName === expected.actionName &&
            (!('actionCode' in expected) || e.actionCode === expected.actionCode));
    return matchedEvents.length >= expectedCount;
  });
}

describe('User Metrics', () => {
  it('dispatches dock and undock events', async ({devToolsPage}) => {
    await setupInspectorFrontendHostStub(devToolsPage);
    await devToolsPage.evaluate(() => {
      self.Host.userMetrics.actionTaken(self.Host.UserMetrics.Action.WindowDocked);
      self.Host.userMetrics.actionTaken(self.Host.UserMetrics.Action.WindowUndocked);
    });
    await assertHistogramEventsInclude(
        [
          {
            actionName: 'DevTools.ActionTaken',
            actionCode: 1,  // WindowDocked.
          },
          {
            actionName: 'DevTools.ActionTaken',
            actionCode: 2,  // WindowUndocked.
          },
        ],
        devToolsPage);
  });

  it('dispatches a metric event the console drawer', async ({devToolsPage}) => {
    await setupInspectorFrontendHostStub(devToolsPage);
    await devToolsPage.page.bringToFront();
    await devToolsPage.page.keyboard.press('Escape');
    await devToolsPage.page.waitForSelector('.console-view');

    await assertHistogramEventsInclude(
        [
          {
            actionName: 'DevTools.PanelShown',
            actionCode: 10,  // drawer-console-view.
          },
          {
            actionName: 'DevTools.KeyboardShortcutFired',
            actionCode: 17,  // main.toggle-drawer
          },
        ],
        devToolsPage,
    );
  });

  it('dispatches events for views', async ({devToolsPage, inspectedPage}) => {
    await setupInspectorFrontendHostStub(devToolsPage);
    await navigateToPerformanceTab(devToolsPage, inspectedPage, undefined);

    await assertHistogramEventsInclude(
        [
          {
            actionName: 'DevTools.PanelShown',
            actionCode: 1,  // Elements (at launch).
          },
          {
            actionName: 'DevTools.PanelShown',
            actionCode: 5,  // Timeline.
          },
        ],
        devToolsPage,
    );
  });

  it('dispatches events for triple dot items', async ({devToolsPage}) => {
    await setupInspectorFrontendHostStub(devToolsPage);
    await openPanelViaMoreTools(devToolsPage, 'Animations');

    await assertHistogramEventsInclude(
        [
          {
            actionName: 'DevTools.PanelShown',
            actionCode: 11,  // 'animations'.
          },
        ],
        devToolsPage,
    );
  });

  it('dispatches events for opening issues drawer via hamburger menu', async ({devToolsPage}) => {
    await setupInspectorFrontendHostStub(devToolsPage);
    await openPanelViaMoreTools(devToolsPage, 'Issues');

    await assertHistogramEventsInclude(
        [
          {
            actionName: 'DevTools.IssuesPanelOpenedFrom',
            actionCode: 3,  // 'HamburgerMenu'.
          },
          {
            actionName: 'DevTools.PanelShown',
            actionCode: 37,  // 'issues-pane'.
          },
        ],
        devToolsPage,
    );
  });

  it('dispatches event when opening issues drawer via command menu', async ({devToolsPage}) => {
    await setupInspectorFrontendHostStub(devToolsPage);
    await openCommandMenu(devToolsPage);
    await devToolsPage.typeText('issues');
    await devToolsPage.waitFor('.filtered-list-widget-item');
    await devToolsPage.pressKey('Enter');
    await devToolsPage.waitFor('[aria-label="Issues panel"]');

    await assertHistogramEventsInclude(
        [
          {
            actionName: 'DevTools.IssuesPanelOpenedFrom',
            actionCode: 5,  // CommandMenu
          },
        ],
        devToolsPage,
    );
  });

  it('dispatches an event when F1 is used to open settings', async ({devToolsPage}) => {
    await setupInspectorFrontendHostStub(devToolsPage);
    await devToolsPage.page.keyboard.press('F1');
    await devToolsPage.waitFor('.settings-window-main');

    await assertHistogramEventsInclude(
        [
          {
            actionName: 'DevTools.PanelShown',
            actionCode: 29,
          },
          {
            actionName: 'DevTools.KeyboardShortcutFired',
            actionCode: 22,  // settings.show
          },
        ],
        devToolsPage,
    );
  });

  it('dispatches an event when Ctrl/Meta+F8 is used to deactivate breakpoints', async ({devToolsPage}) => {
    await setupInspectorFrontendHostStub(devToolsPage);
    await devToolsPage.click('#tab-sources');
    await devToolsPage.waitFor('#sources-panel-sources-view');

    await devToolsPage.pressKey('F8', {control: true});

    await devToolsPage.waitFor('[aria-label="Activate breakpoints"]');

    await assertHistogramEventsInclude(
        [
          {
            actionName: 'DevTools.PanelShown',
            actionCode: 4,  // sources
          },
          {
            actionName: 'DevTools.KeyboardShortcutFired',
            actionCode: 35,  // debugger.toggle-breakpoints-active
          },
        ],
        devToolsPage,
    );
  });

  it('dispatches an event when the keybindSet setting is changed', async ({devToolsPage}) => {
    await setupInspectorFrontendHostStub(devToolsPage);
    await devToolsPage.page.keyboard.press('F1');
    await devToolsPage.waitFor('.settings-window-main');
    await devToolsPage.click('[aria-label="Shortcuts"]');
    await devToolsPage.waitFor('.keybinds-set-select');

    const keybindSetSelect = await devToolsPage.$('.keybinds-set-select select');
    await keybindSetSelect!.select('vsCode');

    await assertHistogramEventsInclude(
        [
          {
            actionName: 'DevTools.PanelShown',
            actionCode: 29,  // settings-preferences
          },
          {
            actionName: 'DevTools.KeyboardShortcutFired',
            actionCode: 22,  // settings.show
          },
          {
            actionName: 'DevTools.PanelShown',
            actionCode: 38,  // settings-keybinds
          },
          {
            actionName: 'DevTools.KeybindSetSettingChanged',
            actionCode: 1,  // vsCode
          },
        ],
        devToolsPage,
    );
  });

  it('dispatches an event when experiments are enabled and disabled', async ({devToolsPage}) => {
    await setupInspectorFrontendHostStub(devToolsPage);
    await openSettingsTab(devToolsPage, 'Experiments');
    const customThemeCheckbox = await devToolsPage.waitFor('[title="Protocol Monitor"]');
    // Enable the experiment
    await customThemeCheckbox.click();
    // Disable the experiment
    await customThemeCheckbox.click();

    await assertHistogramEventsInclude(
        [
          {
            actionName: 'DevTools.PanelShown',
            actionCode: 29,  // settings-preferences
          },
          {
            actionName: 'DevTools.PanelShown',
            actionCode: 31,  // Experiments
          },
          {
            actionName: 'DevTools.ExperimentEnabled',
            actionCode: 13,  // Protocol Monitor
          },
          {
            actionName: 'DevTools.ExperimentDisabled',
            actionCode: 13,  // Protocol Monitor
          },
        ],
        devToolsPage,
    );
  });

  it('dispatches an event when experiments are initialized at launch', async ({devToolsPage}) => {
    await setupInspectorFrontendHostStub(devToolsPage);
    await assertHistogramEventsInclude(
        [
          {
            actionName: 'DevTools.ExperimentEnabledAtLaunch',
            actionCode: 13,  // Enabled by default: protocol-monitor
          },
        ],
        devToolsPage,
    );
  });

  it('records the selected language', async ({devToolsPage}) => {
    await setupInspectorFrontendHostStub(devToolsPage);
    await assertHistogramEventsInclude(
        [
          {
            actionName: 'DevTools.Language',
            actionCode: 17,  // en-US
          },
        ],
        devToolsPage,
    );
  });

  it('records the sync setting', async ({devToolsPage}) => {
    await setupInspectorFrontendHostStub(devToolsPage);
    await assertHistogramEventsInclude(
        [{
          actionName: 'DevTools.SyncSetting',
          actionCode: 1,  // Chrome Sync is disabled
        }],
        devToolsPage,
    );
  });
});

describe('User Metric with deferent initial panel', () => {
  setup({panel: 'network'});

  it('dispatches events for view shown at launch', async ({devToolsPage}) => {
    await setupInspectorFrontendHostStub(devToolsPage);

    await assertHistogramEventsInclude(
        [{
          actionName: 'DevTools.PanelShown',
          actionCode: 3,  // Network.
        }],
        devToolsPage,
    );
  });
  it('tracks panel loading', async ({devToolsPage}) => {
    await setupInspectorFrontendHostStub(devToolsPage);
    // We specify the selected panel here because the default behavior is to go to the
    // elements panel, but this means we won't get the PanelLoaded event. Instead we
    // request that the resetPages helper sets the network as the target panel, and
    // we wait for the network in the test. This means, in turn, we get the PanelLoaded
    // event.
    await devToolsPage.waitFor('.network .network-toolbar-container');

    await assertHistogramPerformanceEventsInclude(['DevTools.Launch.Network'], devToolsPage);
  });
});

describe('User Metric with setting', () => {
  setup({
    devToolsSettings: {
      'inspector.drawer-split-view-state': {horizontal: {showMode: 'Both'}},
    },
  });

  it('dispatches events for drawer shown at launch', async ({devToolsPage}) => {
    await setupInspectorFrontendHostStub(devToolsPage);

    await assertHistogramEventsInclude(
        [{
          actionName: 'DevTools.PanelShown',
          actionCode: 10,  // drawer-console-view.
        }],
        devToolsPage,
    );
  });
});

describe('User Metric with experiment', () => {
  setup({
    enabledFeatures: ['DevToolsVerticalDrawer'],
  });

  it('dispatches a metric event during drawer orientation toggle', async ({devToolsPage}) => {
    await setupInspectorFrontendHostStub(devToolsPage);

    await devToolsPage.pressKey('Escape', {shift: true});

    await assertHistogramEventsInclude(
        [{
          actionName: 'DevTools.KeyboardShortcutFired',
          actionCode: 119,  // main.toggle-drawer-orientation
        }],
        devToolsPage);
  });
});

describe('User metrics for CSS overview', () => {
  it('dispatch events when capture overview button hit', async ({devToolsPage, inspectedPage}) => {
    await setupInspectorFrontendHostStub(devToolsPage);
    await inspectedPage.goToResource('css_overview/default.html');
    await navigateToCssOverviewTab(devToolsPage);

    await startCaptureCSSOverview(devToolsPage);

    await assertHistogramEventsInclude(
        [
          {
            actionName: 'DevTools.PanelShown',
            actionCode: 39,  // cssoverview
          },
          {
            actionName: 'DevTools.ActionTaken',
            actionCode: 41,  // CaptureCssOverviewClicked
          },
        ],
        devToolsPage,
    );
  });
});

describe('User Metrics for Issue Panel', () => {
  it('dispatches an event when a SharedArrayBufferIssue is created', async ({devToolsPage, inspectedPage}) => {
    await setupInspectorFrontendHostStub(devToolsPage);
    await openPanelViaMoreTools(devToolsPage, 'Issues');
    await inspectedPage.goToResource('issues/sab-issue.rawresponse');
    await devToolsPage.waitFor('.issue');

    await assertHistogramEventsInclude(
        [
          {
            actionName: 'DevTools.IssueCreated',
            actionCode: 37,  // SharedArrayBufferIssue::CreationIssue
          },
          {
            actionName: 'DevTools.IssueCreated',
            actionCode: 60,  // DeprecationIssue
          },
          {
            actionName: 'DevTools.IssueCreated',
            actionCode: 36,  // SharedArrayBufferIssue::TransferIssue
          },
        ],
        devToolsPage,
    );
  });

  it('dispatch events when a link to an element is clicked', async ({devToolsPage, inspectedPage}) => {
    await setupInspectorFrontendHostStub(devToolsPage);
    await openPanelViaMoreTools(devToolsPage, 'Issues');
    await inspectedPage.goToResource('elements/element-reveal-inline-issue.html');
    await devToolsPage.click('.issue');

    await devToolsPage.waitFor('.element-reveal-icon');
    await devToolsPage.scrollElementIntoView('.element-reveal-icon');
    await devToolsPage.click('.element-reveal-icon');

    await assertHistogramEventsInclude(
        [
          {
            actionName: 'DevTools.IssueCreated',
            actionCode: 1,  // ContentSecurityPolicyIssue
          },
          {
            actionName: 'DevTools.IssueCreated',
            actionCode: 1,  // ContentSecurityPolicyIssue
          },
          {
            actionName: 'DevTools.IssuesPanelIssueExpanded',
            actionCode: 4,  // ContentSecurityPolicy
          },
          {
            actionName: 'DevTools.IssuesPanelResourceOpened',
            actionCode: 7,  // ContentSecurityPolicyElement
          },
        ],
        devToolsPage,
    );
  });

  it('dispatches events when Quirks Mode issues are created', async ({devToolsPage, inspectedPage}) => {
    await setupInspectorFrontendHostStub(devToolsPage);
    await openPanelViaMoreTools(devToolsPage, 'Issues');
    await inspectedPage.goToResource('elements/quirks-mode-iframes.html');
    await devToolsPage.waitFor('.issue');

    await assertHistogramEventsInclude(
        [
          {
            actionName: 'DevTools.IssueCreated',
            actionCode: 58,  // QuirksModeIssue::QuirksMode
          },
          {
            actionName: 'DevTools.IssueCreated',
            actionCode: 59,  // QuirksModeIssue::LimitedQuirksMode
          },
        ],
        devToolsPage,
    );
  });

  it('dispatches an event when a Client Hints are used with invalid origin for DelegateCH',
     async ({devToolsPage, inspectedPage}) => {
       await setupInspectorFrontendHostStub(devToolsPage);
       await openPanelViaMoreTools(devToolsPage, 'Issues');
       await inspectedPage.goToResource('issues/client-hint-issue-DelegateCH-MetaTagAllowListInvalidOrigin.html');
       await devToolsPage.waitFor('.issue');

       await assertHistogramEventsInclude(
           [
             {
               actionName: 'DevTools.IssueCreated',
               actionCode: 61,  // ClientHintIssue::MetaTagAllowListInvalidOrigin
             },
           ],
           devToolsPage,
       );
     });

  it('dispatches an event when a Client Hints are modified by javascript for DelegateCH',
     async ({devToolsPage, inspectedPage}) => {
       await setupInspectorFrontendHostStub(devToolsPage);
       await openPanelViaMoreTools(devToolsPage, 'Issues');
       await inspectedPage.goToResource('issues/client-hint-issue-DelegateCH-MetaTagModifiedHTML.html');
       await devToolsPage.waitFor('.issue');

       await assertHistogramEventsInclude(
           [
             {
               actionName: 'DevTools.IssueCreated',
               actionCode: 62,  // ClientHintIssue::MetaTagModifiedHTML
             },
           ],
           devToolsPage,
       );
     });

  it('dispatches an event when a ElementAccessibility DisallowedSelectChild issue is created',
     async ({devToolsPage, inspectedPage}) => {
       await setupInspectorFrontendHostStub(devToolsPage);
       await openPanelViaMoreTools(devToolsPage, 'Issues');
       await inspectedPage.goToResource('issues/select-element-accessibility-issue-DisallowedSelectChild.html');
       await devToolsPage.waitFor('.issue');

       await assertHistogramEventsInclude(
           [
             {
               actionName: 'DevTools.IssueCreated',
               actionCode: 86,  // ElementAccessibilityIssue::DisallowedSelectChild
             },
           ],
           devToolsPage,
       );
     });

  it('dispatches an event when a ElementAccessibility DisallowedOptGroupChild issue is created',
     async ({devToolsPage, inspectedPage}) => {
       await setupInspectorFrontendHostStub(devToolsPage);
       await openPanelViaMoreTools(devToolsPage, 'Issues');
       await inspectedPage.goToResource('issues/select-element-accessibility-issue-DisallowedOptGroupChild.html');
       await devToolsPage.waitFor('.issue');

       await assertHistogramEventsInclude(
           [
             {
               actionName: 'DevTools.IssueCreated',
               actionCode: 87,  // ElementAccessibilityIssue::DisallowedOptGroupChild
             },
           ],
           devToolsPage,
       );
     });

  it('dispatches an event when a ElementAccessibility NonPhrasingContentOptionChild issue is created',
     async ({devToolsPage, inspectedPage}) => {
       await setupInspectorFrontendHostStub(devToolsPage);
       await openPanelViaMoreTools(devToolsPage, 'Issues');
       await inspectedPage.goToResource('issues/select-element-accessibility-issue-NonPhrasingContentOptionChild.html');
       await devToolsPage.waitFor('.issue');

       await assertHistogramEventsInclude(
           [
             {
               actionName: 'DevTools.IssueCreated',
               actionCode: 88,  // ElementAccessibilityIssue::NonPhrasingContentOptionChild
             },
           ],
           devToolsPage,
       );
     });

  it('dispatches an event when a ElementAccessibility InteractiveContentOptionChild issue is created',
     async ({devToolsPage, inspectedPage}) => {
       await setupInspectorFrontendHostStub(devToolsPage);
       await openPanelViaMoreTools(devToolsPage, 'Issues');
       await inspectedPage.goToResource('issues/select-element-accessibility-issue-InteractiveContentOptionChild.html');
       await devToolsPage.waitFor('.issue');

       await assertHistogramEventsInclude(
           [
             {
               actionName: 'DevTools.IssueCreated',
               actionCode: 89,  // ElementAccessibilityIssue::InteractiveContentOptionChild
             },
           ],
           devToolsPage,
       );
     });

  it('dispatches an event when a ElementAccessibility InteractiveContentLegendChild issue is created',
     async ({devToolsPage, inspectedPage}) => {
       await setupInspectorFrontendHostStub(devToolsPage);
       await openPanelViaMoreTools(devToolsPage, 'Issues');
       await inspectedPage.goToResource('issues/select-element-accessibility-issue-InteractiveContentLegendChild.html');
       await devToolsPage.waitFor('.issue');

       await assertHistogramEventsInclude(
           [
             {
               actionName: 'DevTools.IssueCreated',
               actionCode: 90,  // ElementAccessibilityIssue::InteractiveContentLegendChild
             },
           ],
           devToolsPage,
       );
     });

  it('dispatches an event when a ElementAccessibility InteractiveContentSummaryDescendant issue is created',
     async ({devToolsPage, inspectedPage}) => {
       await setupInspectorFrontendHostStub(devToolsPage);
       await openPanelViaMoreTools(devToolsPage, 'Issues');
       await inspectedPage.goToResource(
           'issues/summary-element-accessibility-issue-InteractiveContentSummaryDescendant.html');
       await devToolsPage.waitFor('.issue');

       await assertHistogramEventsInclude(
           [
             {
               actionName: 'DevTools.IssueCreated',
               actionCode: 113,  // ElementAccessibilityIssue::InteractiveContentSummaryDescendant
             },
           ],
           devToolsPage,
       );
     });
});

describe('User Metrics for menu element accessibility issues', () => {
  setup({enabledFeatures: ['MenuElements']});

  const cases = [
    {reason: 'AnchorMenuDescendant', actionCode: 119},
    {reason: 'InteractiveContentMenuDescendant', actionCode: 120},
    {reason: 'TextMenuDescendant', actionCode: 121},
  ];
  for (const {reason, actionCode} of cases) {
    it(`dispatches an event when a ElementAccessibility ${reason} issue is created`,
        async ({devToolsPage, inspectedPage}) => {
          await setupInspectorFrontendHostStub(devToolsPage);
          await openPanelViaMoreTools(devToolsPage, 'Issues');
          await inspectedPage.goToResource(`issues/menu-element-accessibility-issue-${reason}.html`);
          await devToolsPage.waitFor('.issue');

          await assertHistogramEventsInclude(
              [
                {
                  actionName: 'DevTools.IssueCreated',
                  actionCode,
                },
              ],
              devToolsPage,
          );
        });
  }
});

describe('User Metrics for CSS custom properties in the Styles pane', () => {
  async function setupTest(devToolsPage: DevToolsPage, inspectedPage: InspectedPage) {
    await setupInspectorFrontendHostStub(devToolsPage);
    await inspectedPage.goToResource('elements/css-variables.html');
    await navigateToSidePane(devToolsPage, 'Styles');
    await waitForElementsStyleSection(devToolsPage, undefined);
    await focusElementsTree(devToolsPage);
  }

  it('dispatch events when custom property link is clicked', async ({devToolsPage, inspectedPage}) => {
    await setupTest(devToolsPage, inspectedPage);
    await devToolsPage.page.keyboard.press('ArrowRight');
    await waitForContentOfSelectedElementsNode(devToolsPage,
                                               '<div id=\u200B"properties-to-inspect">\u200B</div>\u200B');

    const testElementRule = await getStyleRule(devToolsPage, '#properties-to-inspect');
    await devToolsPage.click('.link-swatch-link', {root: testElementRule});
    await assertHistogramEventsInclude(
        [
          {
            actionName: 'DevTools.ActionTaken',
            actionCode: 47,  // CustomPropertyLinkClicked
          },
        ],
        devToolsPage,
    );
  });

  it('dispatch events when a custom property value is edited', async ({devToolsPage, inspectedPage}) => {
    await setupTest(devToolsPage, inspectedPage);
    await editCSSProperty(devToolsPage, 'body, body', '--color', '#f06');
    await assertHistogramEventsInclude(
        [
          {
            actionName: 'DevTools.ActionTaken',
            actionCode: 14,  // StyleRuleEdited
          },
          {
            actionName: 'DevTools.ActionTaken',
            actionCode: 48,  // CustomPropertyEdited
          },
        ],
        devToolsPage,
    );
  });
});

describe('User Metrics for the Page Resource Loader', () => {
  it('dispatches an event when a source map is loaded', async ({devToolsPage, inspectedPage}) => {
    await setupInspectorFrontendHostStub(devToolsPage);
    await inspectedPage.goToResource('sources/script-with-sourcemap-without-mappings.html');
    await waitForHistogramEvent(
        {
          actionName: 'DevTools.DeveloperResourceLoaded',
          actionCode: 0,  // LoadThroughPageViaTarget
        },
        undefined,
        devToolsPage,
    );
    await waitForHistogramEvent(
        {
          actionName: 'DevTools.DeveloperResourceScheme',
        },
        undefined,
        devToolsPage,
    );
  });
});

describe('User Metrics for clicking stylesheet request initiators', () => {
  const expectedAction = {
    actionName: 'DevTools.ActionTaken',
    actionCode: 80,  // StyleSheetInitiatorLinkClicked
  };
  it('dispatches an event when clicked in the console', async ({devToolsPage, inspectedPage}) => {
    await setupInspectorFrontendHostStub(devToolsPage);
    async function clickOnLinkWithText(text: string, root?: puppeteer.ElementHandle) {
      const element = await devToolsPage.click(`text/${text}`, {root});
      assert.isTrue(
          await element.evaluate(e => e.classList.contains('devtools-link')),
          'Clicked element was not a devtools link');
    }

    await navigateToConsoleTab(devToolsPage);
    await inspectedPage.goToResource('network/stylesheet-resources.html');
    const consoleMessages = await devToolsPage.waitFor(CONSOLE_MESSAGES_SELECTOR);

    await clickOnLinkWithText('stylesheet-resources.html:2', consoleMessages);
    await waitForHistogramEvent(
        expectedAction,
        1,
        devToolsPage,
    );
    await waitForSourcesPanel(devToolsPage);
    await navigateToConsoleTab(devToolsPage);
    await clickOnLinkWithText('stylesheet-resources.html:8', consoleMessages);
    await waitForHistogramEvent(
        expectedAction,
        2,
        devToolsPage,
    );
    await waitForSourcesPanel(devToolsPage);
    await navigateToConsoleTab(devToolsPage);
    await clickOnLinkWithText('stylesheet-resources.css:8', consoleMessages);
    await waitForHistogramEvent(
        expectedAction,
        3,
        devToolsPage,
    );
  });
  it('dispatches an event when clicked in the Network panel', async ({devToolsPage, inspectedPage}) => {
    await setupInspectorFrontendHostStub(devToolsPage);
    async function clickOnInitiatorLink(resource: string) {
      const resourceURL = `${inspectedPage.getResourcesPath()}/network/${resource}`;
      const element = await devToolsPage.click(`[title="${resourceURL}"] ~ .initiator-column .devtools-link`);
      assert.isTrue(
          await element.evaluate(e => e.classList.contains('devtools-link')),
          'Clicked element was not a devtools link');
    }
    await navigateToNetworkTab(devToolsPage, inspectedPage, 'stylesheet-resources.html');

    await clickOnInitiatorLink('missing.css');
    await waitForHistogramEvent(
        expectedAction,
        1,
        devToolsPage,
    );
    await waitForSourcesPanel(devToolsPage);
    await openNetworkTab(devToolsPage);
    await clickOnInitiatorLink('missing2.css');
    await waitForHistogramEvent(
        expectedAction,
        2,
        devToolsPage,
    );
    await waitForSourcesPanel(devToolsPage);
    await openNetworkTab(devToolsPage);
    await clickOnInitiatorLink('missing3.css');
    await waitForHistogramEvent(
        expectedAction,
        3,
        devToolsPage,
    );
  });
});

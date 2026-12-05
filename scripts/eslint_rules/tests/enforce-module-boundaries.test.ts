// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import rule from '../lib/enforce-module-boundaries.ts';

import {RuleTester} from './utils/RuleTester.ts';

new RuleTester().run('enforce-module-boundaries', rule, {
  valid: [
    {
      name: 'allows globalThis.InspectorFrontendHost inside core/host',
      code: 'const host = globalThis.InspectorFrontendHost;',
      filename: 'front_end/core/host/InspectorFrontendHost.ts',
    },
    {
      name: 'allows InspectorFrontendHostInstance outside core/host',
      code: 'Host.InspectorFrontendHost.InspectorFrontendHostInstance.bringToFront();',
      filename: 'front_end/panels/network/NetworkPanel.ts',
    },
    {
      name: 'allows HostRuntime.IS_NODE and IS_BROWSER inside core/platform',
      code: 'const flag = HostRuntime.IS_NODE || Platform.HostRuntime.IS_BROWSER;',
      filename: 'front_end/core/platform/HostRuntime.ts',
    },
    {
      name: 'allows Platform.HostRuntime.HOST_RUNTIME methods outside core/platform',
      code: 'const ua = Platform.HostRuntime.HOST_RUNTIME.getUserAgent();',
      filename: 'front_end/models/emulation/DeviceModeModel.ts',
    },
    {
      name: 'allows SDK.EmulationModel and emulationAgent() outside panels/emulation',
      code:
          'const model = target.model(SDK.EmulationModel.EmulationModel); target.emulationAgent().invoke_clearDeviceMetricsOverride();',
      filename: 'front_end/models/emulation/DeviceModeModel.ts',
    },
    {
      name: 'allows SDK.EmulationModel in panels/emulation unit tests',
      code: 'const model = target.model(SDK.EmulationModel.EmulationModel);',
      filename: 'front_end/panels/emulation/DeviceModeToolbar.test.ts',
    },
    {
      name: 'allows models/emulation EmulationModel alias in panels/emulation',
      code: 'const mode = EmulationModel.DeviceModeModel.Type.Responsive;',
      filename: 'front_end/panels/emulation/DeviceModeToolbar.ts',
    },
  ],
  invalid: [
    {
      name: 'bans globalThis.InspectorFrontendHost outside core/host',
      code: 'globalThis.InspectorFrontendHost.bringToFront();',
      filename: 'front_end/panels/network/NetworkPanel.ts',
      errors: [{messageId: 'noGlobalInspectorFrontendHost'}],
    },
    {
      name: 'bans window.InspectorFrontendHost outside core/host',
      code: 'const host = window.InspectorFrontendHost;',
      filename: 'front_end/ui/legacy/InspectorView.ts',
      errors: [{messageId: 'noGlobalInspectorFrontendHost'}],
    },
    {
      name: 'bans HostRuntime.IS_NODE outside core/platform',
      code: 'if (HostRuntime.IS_NODE) {}',
      filename: 'front_end/models/trace/Processor.ts',
      errors: [{messageId: 'noHostRuntimeEnvironmentCheck'}],
    },
    {
      name: 'bans Platform.HostRuntime.IS_BROWSER outside core/platform',
      code: 'if (Platform.HostRuntime.IS_BROWSER) {}',
      filename: 'front_end/core/sdk/Target.ts',
      errors: [{messageId: 'noHostRuntimeEnvironmentCheck'}],
    },
    {
      name: 'bans importing IS_NODE or IS_BROWSER from HostRuntime outside core/platform',
      code: 'import {IS_NODE, IS_BROWSER} from \'../../core/platform/HostRuntime.js\';',
      filename: 'front_end/models/trace/Processor.ts',
      errors: [{messageId: 'noHostRuntimeEnvironmentCheck'}, {messageId: 'noHostRuntimeEnvironmentCheck'}],
    },
    {
      name: 'bans target.emulationAgent() inside panels/emulation',
      code: 'target.emulationAgent().invoke_setTouchEmulationEnabled({enabled: true});',
      filename: 'front_end/panels/emulation/DeviceModeView.ts',
      errors: [{messageId: 'noEmulationCdpInPanel'}],
    },
    {
      name: 'bans SDK.EmulationModel inside panels/emulation',
      code: 'const model = target.model(SDK.EmulationModel.EmulationModel);',
      filename: 'front_end/panels/emulation/AdvancedApp.ts',
      errors: [{messageId: 'noEmulationCdpInPanel'}],
    },
  ],
});

// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import rule from '../lib/prefer-update-host-config.ts';

import {RuleTester} from './utils/RuleTester.ts';

const filename = 'front_end/panels/foo/Foo.test.ts';

new RuleTester().run('prefer-update-host-config', rule, {
  valid: [
    {
      name: 'allows updateHostConfig()',
      code: 'updateHostConfig({devToolsFoo: {enabled: true}});',
      filename,
    },
    {
      name: 'allows reading host config',
      code: 'const enabled = Root.Runtime.hostConfig.devToolsFoo?.enabled;',
      filename,
    },
    {
      name: 'allows assigning host config values to other variables',
      code: 'let original; original = Root.Runtime.hostConfig.devToolsFoo;',
      filename,
    },
    {
      name: 'allows Object.assign into other objects',
      code: 'Object.assign(config, Root.Runtime.hostConfig);',
      filename,
    },
    {
      name: 'allows mutating an unrelated hostConfig object',
      code: 'settings.hostConfig.devToolsFoo = {enabled: true};',
      filename,
    },
  ],
  invalid: [
    {
      name: 'flags assigning a host config feature',
      code: 'Root.Runtime.hostConfig.devToolsFoo = {enabled: true};',
      filename,
      errors: [{messageId: 'directMutation'}],
    },
    {
      name: 'flags assigning a nested host config property',
      code: 'Root.Runtime.hostConfig.devToolsFoo!.enabled = true;',
      filename,
      errors: [{messageId: 'directMutation'}],
    },
    {
      name: 'flags computed host config keys',
      code: 'Root.Runtime.hostConfig[\'devToolsFoo\'] = {enabled: true};',
      filename,
      errors: [{messageId: 'directMutation'}],
    },
    {
      name: 'flags restoring a saved host config value',
      code: 'Root.Runtime.hostConfig.devToolsFoo = original;',
      filename,
      errors: [{messageId: 'directMutation'}],
    },
    {
      name: 'flags Object.assign into host config',
      code: 'Object.assign(Root.Runtime.hostConfig, {devToolsFoo: {enabled: true}});',
      filename,
      errors: [{messageId: 'directMutation'}],
    },
    {
      name: 'flags deleting a host config key',
      code: 'delete Root.Runtime.hostConfig.devToolsFoo;',
      filename,
      errors: [{messageId: 'directMutation'}],
    },
  ],
});

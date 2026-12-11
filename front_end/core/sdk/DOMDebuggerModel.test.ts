// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';

import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../testing/SettingsHelpers.js';
import {TestUniverse} from '../../testing/TestUniverse.js';

interface RecordedCommands {
  setUrls: string[];
  removeUrls: string[];
}

function createXHRBreakpointConnection(): {connection: MockCDPConnection, commands: RecordedCommands} {
  const commands: RecordedCommands = {setUrls: [], removeUrls: []};
  const connection = new MockCDPConnection();
  connection.setSuccessHandler('DOMDebugger.setBreakOnCSPViolation', () => ({}));
  connection.setSuccessHandler('DOMDebugger.setXHRBreakpoint', ({url}) => {
    commands.setUrls.push(url);
    return {};
  });
  connection.setSuccessHandler('DOMDebugger.removeXHRBreakpoint', ({url}) => {
    commands.removeUrls.push(url);
    return {};
  });
  return {connection, commands};
}

describe('DOMDebuggerManager', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();

  let universe: TestUniverse;

  beforeEach(() => {
    universe = new TestUniverse();
    universe.domDebuggerManager.initialize();
  });

  afterEach(() => {
    universe.dispose();
  });

  it('sends DOMDebugger.setXHRBreakpoint only when adding an enabled XHR breakpoint', () => {
    const {connection, commands} = createXHRBreakpointConnection();
    universe.createTarget({connection});
    const manager = universe.domDebuggerManager;

    manager.addXHRBreakpoint('foo', true);
    manager.addXHRBreakpoint('bar', false);

    assert.deepEqual(commands.setUrls, ['foo']);
    assert.deepEqual(commands.removeUrls, []);
    assert.isTrue(manager.xhrBreakpoints().get('foo'));
    assert.isFalse(manager.xhrBreakpoints().get('bar'));
  });

  it('sends DOMDebugger.setXHRBreakpoint and removeXHRBreakpoint when toggling XHR breakpoints', () => {
    const {connection, commands} = createXHRBreakpointConnection();
    universe.createTarget({connection});
    const manager = universe.domDebuggerManager;

    manager.addXHRBreakpoint('', true);
    manager.toggleXHRBreakpoint('', false);
    assert.deepEqual(commands.setUrls, ['']);
    assert.deepEqual(commands.removeUrls, ['']);
    assert.isFalse(manager.xhrBreakpoints().get(''));

    manager.toggleXHRBreakpoint('', true);
    assert.deepEqual(commands.setUrls, ['', '']);
    assert.isTrue(manager.xhrBreakpoints().get(''));
  });

  it('sends DOMDebugger.removeXHRBreakpoint only when removing an enabled XHR breakpoint', () => {
    const {connection, commands} = createXHRBreakpointConnection();
    universe.createTarget({connection});
    const manager = universe.domDebuggerManager;

    manager.addXHRBreakpoint('foo', true);
    manager.addXHRBreakpoint('bar', false);

    manager.removeXHRBreakpoint('foo');
    manager.removeXHRBreakpoint('bar');

    assert.deepEqual(commands.removeUrls, ['foo']);
    assert.isFalse(manager.xhrBreakpoints().has('foo'));
    assert.isFalse(manager.xhrBreakpoints().has('bar'));
  });

  it('applies enabled XHR breakpoints to newly attached targets', () => {
    const manager = universe.domDebuggerManager;
    manager.addXHRBreakpoint('foo', true);
    manager.addXHRBreakpoint('bar', false);
    manager.addXHRBreakpoint('', true);

    const {connection, commands} = createXHRBreakpointConnection();
    universe.createTarget({connection});

    assert.deepEqual(commands.setUrls, ['foo', '']);
    assert.deepEqual(commands.removeUrls, []);
  });
});
